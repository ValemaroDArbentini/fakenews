// 📄 Назначение: Подъём нового слоя снизу. Следующий слой генерируется заранее и хранится в сессии (для превью в UI).
// 📍 Путь: /api/Services/SpawnService.cs

using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TelegramBlock.DbContext;
using TelegramBlock.Entities;

namespace TelegramBlock.Logic
{
    public class SpawnService : ISpawnService
    {
        private readonly GameDbContext _db;
        private readonly Random _rnd = new();

        // Веса частей речи: чаще существительные, глаголы и местоимения («кто что сделал»),
        // реже наречия/прилагательные, ещё реже междометия и служебные слова — чтобы заголовки читались как фразы
        private static readonly Dictionary<string, double> PosWeights = new()
        {
            ["noun"] = 0.3, ["verb"] = 0.3, ["pron"] = 0.12, ["adj"] = 0.1, ["adv"] = 0.1,
            ["interj"] = 0.04, ["other"] = 0.04
        };

        public SpawnService(GameDbContext db) { _db = db; }

        public SpawnOutcome TrySpawnLayer(Guid sessionId)
        {
            var session = _db.GameSessions.Include(s => s.Figures).FirstOrDefault(s => s.Id == sessionId)
                ?? throw new KeyNotFoundException("Session not found.");

            // Блок на верхней строке — поднимать некуда: конец игры
            if (session.Figures.SelectMany(f => f.BlockCoords).Any(c => Grid.From(c).y >= Board.Rows))
                return new SpawnOutcome { GameOver = true };

            foreach (var fig in session.Figures)
            {
                fig.BlockCoords = fig.BlockCoords.Select(c => { var p = Grid.From(c); return Grid.To((p.x, p.y + 1)); }).ToArray();
                fig.HeadCoord = fig.BlockCoords[0];
            }

            var layer = EnsureNextLayer(session);
            var added = new List<Figure>();
            foreach (var slot in layer)
            {
                var coords = Enumerable.Range(0, slot.word.Length).Select(i => Grid.To((slot.x + i, 1))).ToArray();
                var figure = new Figure
                {
                    Id = Guid.NewGuid(),
                    GameSessionId = session.Id,
                    Length = slot.word.Length,
                    Word = slot.word,
                    PartOfSpeech = slot.pos,
                    HeadCoord = coords[0],
                    BlockCoords = coords,
                    IsFixed = true,
                    Locale = session.Locale,
                    LexemeId = slot.lexemeId
                };
                _db.Figures.Add(figure);
                // _db.Figures.Add уже добавил фигуру в session.Figures (fixup по FK) — без дубля в списке
                if (!session.Figures.Contains(figure)) session.Figures.Add(figure);
                added.Add(figure);
            }

            // Сразу готовим следующий слой, чтобы игрок видел его заранее
            session.NextLayer = JsonSerializer.Serialize(GenerateLayer(session.Locale));
            foreach (var f in session.Figures) f.IsFixed = GridPhysics.HasFullSupport(session.Figures, f);
            _db.SaveChanges();
            return new SpawnOutcome { GameOver = false, AddedFigures = added, TotalFigures = session.Figures.Count };
        }

        public List<LayerSlot> EnsureNextLayer(GameSession session)
        {
            if (!string.IsNullOrEmpty(session.NextLayer))
            {
                try
                {
                    var parsed = JsonSerializer.Deserialize<List<LayerSlot>>(session.NextLayer);
                    if (parsed is { Count: > 0 }) return parsed;
                }
                catch (JsonException) { /* повреждённое значение — сгенерируем заново */ }
            }
            var layer = GenerateLayer(session.Locale);
            session.NextLayer = JsonSerializer.Serialize(layer);
            return layer;
        }

        public static List<LayerSlot> ParseLayer(string? json)
        {
            if (string.IsNullOrEmpty(json)) return new();
            try { return JsonSerializer.Deserialize<List<LayerSlot>>(json) ?? new(); } catch (JsonException) { return new(); }
        }

        private List<LayerSlot> GenerateLayer(string locale)
        {
            var words = _db.Lexemes.AsNoTracking()
                .Where(l => l.Locale == locale && l.Word.Length >= 1 && l.Word.Length <= 5)
                .Select(l => new { l.Id, l.Word, l.PartOfSpeech })
                .ToList();
            var byLen = words.GroupBy(w => w.Word.Length).ToDictionary(g => g.Key, g => g.ToList());

            return LayerGenerator.Generate(_rnd, len =>
            {
                if (!byLen.TryGetValue(len, out var list) || list.Count == 0) return null;
                // сначала выбираем часть речи по весам (среди доступных для этой длины), затем слово
                var groups = list.GroupBy(w => w.PartOfSpeech ?? "other").ToList();
                double total = groups.Sum(g => PosWeights.GetValueOrDefault(g.Key, 0.05));
                double roll = _rnd.NextDouble() * total;
                var chosen = groups[^1];
                foreach (var g in groups)
                {
                    roll -= PosWeights.GetValueOrDefault(g.Key, 0.05);
                    if (roll <= 0) { chosen = g; break; }
                }
                var w = chosen.ElementAt(_rnd.Next(chosen.Count()));
                return (w.Word, w.PartOfSpeech, (int?)w.Id);
            });
        }
    }
}
