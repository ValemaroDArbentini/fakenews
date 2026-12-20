// 📄 Назначение: Сервисы хода: перемещение, сгорание/гравитация с очками, оркестратор хода (темп слоёв, серии, вехи)
// 📍 Путь: /api/Services/GameLogicServices.cs

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;
using TelegramBlock.DbContext;
using TelegramBlock.Entities;

namespace TelegramBlock.Logic
{
    // --------------------------- Контракты ---------------------------
    public interface IMoveService
    {
        MoveResult Move(Guid sessionId, Guid figureId, MoveDirection direction);
        (int allowedSteps, string[] path) ComputeFreeSteps(Guid sessionId, Guid figureId, MoveDirection direction, int requestedSteps);
    }

    public interface IBurnAndDropService
    {
        ResolveResult ResolveAll(Guid sessionId, int streak = 1);
    }

    public interface ISpawnService
    {
        SpawnOutcome TrySpawnLayer(Guid sessionId);
        List<LayerSlot> EnsureNextLayer(GameSession session);
    }

    public interface ITurnOrchestrator
    {
        TurnResult ApplyAfterPlayerAction(Guid sessionId);
    }

    public enum MoveDirection { Left = -1, Right = 1 }

    public record MoveResult(bool Success, string? Error, string[]? NewCoords);

    // Сгоревший ряд: Y в момент сгорания, волна каскада, «новость», реакция, очки и бонусы
    public record BurnedRow(Guid id, int y, int cascade, string phrase, string reaction, int score, string[] bonuses);
    public record ResolveResult(int rowsBurned, int cascades, int scoreGained, List<BurnedRow> burned);
    public record Milestone(string kind, int value);
    public record TurnResult(bool gameOver, int rowsBurned, int cascades, int scoreGained, int totalFigures,
        List<BurnedRow> burned, bool layerRaised, Milestone? milestone);

    public class SpawnOutcome
    {
        public bool GameOver { get; set; }
        public List<Figure> AddedFigures { get; set; } = new();
        public int TotalFigures { get; set; }
    }

    // ------------------------ Перемещение ------------------------
    public class MoveService : IMoveService
    {
        private readonly GameDbContext _db;
        private readonly ILogger<MoveService> _logger;
        public MoveService(GameDbContext db, ILogger<MoveService> logger) { _db = db; _logger = logger; }

        public MoveResult Move(Guid sessionId, Guid figureId, MoveDirection direction)
        {
            var session = _db.GameSessions.Include(s => s.Figures).FirstOrDefault(s => s.Id == sessionId);
            if (session == null) return new(false, "Session not found.", null);
            var fig = session.Figures.FirstOrDefault(f => f.Id == figureId);
            if (fig == null) return new(false, "Figure not found.", null);

            int shift = (int)direction;
            var moved = fig.BlockCoords.Select(c => { var p = Grid.From(c); return Grid.To((p.x + shift, p.y)); }).ToArray();
            if (moved.Any(p => Grid.From(p).x < 1 || Grid.From(p).x > Board.Cols))
                return new(false, "Out of bounds.", null);

            var occupied = session.Figures.Where(f => f.Id != fig.Id).SelectMany(f => f.BlockCoords).ToHashSet();
            if (moved.Any(occupied.Contains))
                return new(false, "Target occupied.", null);

            fig.BlockCoords = moved;
            fig.HeadCoord = moved.First();
            _db.SaveChanges();
            return new(true, null, moved);
        }

        public (int allowedSteps, string[] path) ComputeFreeSteps(Guid sessionId, Guid figureId, MoveDirection direction, int requestedSteps)
        {
            var session = _db.GameSessions.Include(s => s.Figures).First(x => x.Id == sessionId);
            var fig = session.Figures.First(x => x.Id == figureId);
            int dir = (int)direction;
            int allowed = Math.Min(Math.Clamp(requestedSteps, 1, Board.Cols), Board.MaxSteps(session.Figures, fig, dir));
            var head = Grid.From(fig.BlockCoords[0]);
            var path = Enumerable.Range(1, allowed).Select(i => Grid.To((head.x + dir * i, head.y))).ToArray();
            return (allowed, path);
        }
    }

    // -------------------- Сгорание и гравитация --------------------
    public class BurnAndDropService : IBurnAndDropService
    {
        private readonly GameDbContext _db;
        private readonly ILogger<BurnAndDropService> _logger;
        public BurnAndDropService(GameDbContext db, ILogger<BurnAndDropService> logger) { _db = db; _logger = logger; }

        public ResolveResult ResolveAll(Guid sessionId, int streak = 1)
        {
            var session = _db.GameSessions.Include(s => s.Figures).First(x => x.Id == sessionId);
            int totalRows = 0, cascade = 0, gained = 0;
            var burned = new List<BurnedRow>();
            while (true)
            {
                var figs = session.Figures.ToList();
                bool fell = Board.Drop(figs);
                var full = Board.FullRows(figs);
                if (full.Count == 0)
                {
                    if (!fell) break; else continue;
                }
                cascade++;
                totalRows += full.Count;
                foreach (var y in full)
                {
                    var row = Board.RowFigures(figs, y).ToList();
                    var rs = Scoring.ForRow(row.Select(f => (f.Word, f.PartOfSpeech)).ToList(), full.Count, cascade, streak);
                    gained += rs.score;
                    burned.Add(Register(session, y, cascade, string.Join(' ', row.Select(f => f.Word)), rs));
                }

                foreach (var f in figs)
                {
                    var blocks = f.BlockCoords.Select(Grid.From).Where(b => !full.Contains(b.y)).ToList();
                    int dropBy(int y) => full.Count(r => r < y);
                    f.BlockCoords = blocks.Select(b => Grid.To((b.x, b.y - dropBy(b.y)))).ToArray();
                    if (f.BlockCoords.Length > 0) f.HeadCoord = f.BlockCoords[0];
                }
                foreach (var empty in figs.Where(f => f.BlockCoords.Length == 0).ToList())
                {
                    session.Figures.Remove(empty);
                    _db.Figures.Remove(empty);
                }
            }
            session.Score += gained;
            session.BurnedRowsTotal += totalRows;
            _db.SaveChanges();
            return new ResolveResult(totalRows, cascade, gained, burned);
        }

        private BurnedRow Register(GameSession s, int rowY, int cascade, string phrase, RowScore rs)
        {
            var reaction = Headlines.PickReaction(s.Locale);
            var id = Guid.NewGuid();
            _db.BurnEvents.Add(new BurnEvent
            {
                Id = Guid.NewGuid(), GameSessionId = s.Id, OccurredAt = DateTime.UtcNow,
                RowY = rowY, CascadeLevel = cascade, ScoreAwarded = rs.score
            });
            _db.BroadcastedLines.Add(new BroadcastedLine
            {
                Id = id, GameSessionId = s.Id, SentAt = DateTime.UtcNow,
                Phrase = phrase, SourceRow = rowY, WasWinMoment = cascade > 1,
                Reaction = reaction, Locale = s.Locale, Score = rs.score, Tags = string.Join(',', rs.bonuses)
            });
            return new BurnedRow(id, rowY, cascade, phrase, reaction, rs.score, rs.bonuses);
        }
    }

    // ------------------------- Оркестратор хода -------------------------
    public class TurnOrchestrator : ITurnOrchestrator
    {
        public const int MinFigures = 4;
        private readonly IBurnAndDropService _resolver;
        private readonly ISpawnService _spawner;
        private readonly GameDbContext _db;
        private readonly ILogger<TurnOrchestrator> _logger;
        public TurnOrchestrator(IBurnAndDropService resolver, ISpawnService spawner, GameDbContext db, ILogger<TurnOrchestrator> logger)
        { _resolver = resolver; _spawner = spawner; _db = db; _logger = logger; }

        public TurnResult ApplyAfterPlayerAction(Guid sessionId)
        {
            var session = _db.GameSessions.Include(s => s.Figures).First(x => x.Id == sessionId);
            session.TurnNumber++;
            int headlinesBefore = session.BurnedRowsTotal;

            var resolve = _resolver.ResolveAll(sessionId, streak: session.Streak + 1);
            session.Streak = resolve.rowsBurned > 0 ? session.Streak + 1 : 0;

            // Темп: слой поднимается только после N ходов без сгорания (N уменьшается с уровнем)
            bool needLayer = false;
            if (resolve.rowsBurned == 0)
            {
                session.TurnsUntilLayer--;
                if (session.TurnsUntilLayer <= 0) needLayer = true;
            }
            if (session.Figures.Count < MinFigures) needLayer = true;

            bool raised = false;
            if (needLayer)
            {
                var spawn = _spawner.TrySpawnLayer(sessionId);
                if (spawn.GameOver) return EndGame(session, resolve);
                raised = true;
                session.TurnsUntilLayer = Pacing.LayerInterval(Pacing.Level(session.BurnedRowsTotal));
                var settle = _resolver.ResolveAll(sessionId, streak: Math.Max(1, session.Streak));
                resolve = new ResolveResult(resolve.rowsBurned + settle.rowsBurned, resolve.cascades + settle.cascades,
                    resolve.scoreGained + settle.scoreGained, resolve.burned.Concat(settle.burned).ToList());
            }

            // Вехи для win-момента: каждые 5 новостей или каскад
            Milestone? milestone = null;
            if (session.BurnedRowsTotal / Pacing.RowsPerLevel > headlinesBefore / Pacing.RowsPerLevel)
                milestone = new Milestone("level", Pacing.Level(session.BurnedRowsTotal));
            else if (resolve.burned.Any(b => b.cascade > 1))
                milestone = new Milestone("cascade", resolve.burned.Max(b => b.cascade));

            _db.SaveChanges();
            return new(false, resolve.rowsBurned, resolve.cascades, resolve.scoreGained, session.Figures.Count, resolve.burned, raised, milestone);
        }

        private TurnResult EndGame(GameSession session, ResolveResult resolve)
        {
            session.EndedAt = DateTime.UtcNow;
            session.IsWin = false;
            _db.SaveChanges();
            _logger.LogInformation("Game over (session {SessionId}): score={Score}", session.Id, session.Score);
            return new(true, resolve.rowsBurned, resolve.cascades, resolve.scoreGained, session.Figures.Count, resolve.burned, false, null);
        }
    }

    // --------------------------- Утилиты ---------------------------
    public static class Grid
    {
        // X: 1..11 (A..K), Y: 1..17
        public static (int x, int y) From(string coord)
        {
            if (string.IsNullOrWhiteSpace(coord)) throw new ArgumentException("coord is empty");
            return ((coord[0] - 'A') + 1, int.Parse(coord[1..]));
        }
        public static string To((int x, int y) p) => ((char)('A' + (p.x - 1))).ToString() + p.y.ToString();

        public static class SessionLocks
        {
            private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> _locks = new();
            public static async Task<IDisposable> Acquire(Guid sessionId)
            { var sem = _locks.GetOrAdd(sessionId, _ => new SemaphoreSlim(1, 1)); await sem.WaitAsync(); return new Releaser(sem); }
            private sealed class Releaser : IDisposable
            { private readonly SemaphoreSlim _sem; public Releaser(SemaphoreSlim sem) { _sem = sem; } public void Dispose() { _sem.Release(); } }
        }
    }

    public static class Headlines
    {
        private static readonly Dictionary<string, string[]> Reactions = new()
        {
            ["ru"] = new[] { "они там совсем поехали?", "срочно в номер!", "редакция в шоке", "источник пожелал остаться неизвестным", "эксперты разводят руками", "это не шутка" },
            ["en"] = new[] { "have they lost it?", "stop the presses!", "the newsroom is stunned", "sources remain anonymous", "experts are baffled", "this is not a drill" },
            ["es"] = new[] { "¿se han vuelto locos?", "¡última hora!", "la redacción en shock", "fuentes anónimas", "los expertos no lo explican", "no es broma" },
        };
        public static string PickReaction(string? locale)
        {
            var list = Reactions.TryGetValue(locale ?? "ru", out var r) ? r : Reactions["ru"];
            return list[Random.Shared.Next(list.Length)];
        }
    }

    public static class GridPhysics
    {
        // Полная опора: под каждой клеткой дно или блок другой фигуры
        public static bool HasFullSupport(IEnumerable<Figure> all, Figure f)
        {
            var others = all.Where(o => o.Id != f.Id).SelectMany(o => o.BlockCoords).ToHashSet();
            return f.BlockCoords.All(c => { var p = Grid.From(c); return p.y == 1 || others.Contains(Grid.To((p.x, p.y - 1))); });
        }
    }
}
