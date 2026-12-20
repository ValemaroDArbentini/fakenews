// 📄 Назначение: Эндпоинты игрового процесса. ЕДИНЫЙ префикс /game (без дубля /api/game)
// 📍 Путь: /api/Controllers/GameController.cs

using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TelegramBlock.DbContext;
using TelegramBlock.Entities;
using TelegramBlock.Logic;

namespace TelegramBlock.Controllers
{
    [ApiController]
    [Route("game")] // единый префикс
    public class GameController : ControllerBase
    {
        private readonly GameDbContext _db;
        private readonly ILogger<GameController> _logger;
        private readonly IMoveService _moveService;
        private readonly ITurnOrchestrator _orchestrator;
        private readonly ISpawnService _spawner;
        private readonly IBurnAndDropService _resolver;

        private const int InitialLayers = 3;
        public const int HintsPerGame = 3;

        public GameController(GameDbContext db, ILogger<GameController> logger, IMoveService moveService, ITurnOrchestrator orchestrator,
            ISpawnService spawner, IBurnAndDropService resolver)
        {
            _db = db; _logger = logger; _moveService = moveService; _orchestrator = orchestrator; _spawner = spawner; _resolver = resolver;
        }

        // ------------------------------ SESSION ------------------------------
        [HttpPost("session")]
        [Produces("application/json")]
        public IActionResult CreateSession([FromQuery] string? locale = null)
        {
            var loc = (locale ?? "ru").Trim().ToLowerInvariant();
            if (!LexemeSeeder.Locales.Contains(loc)) loc = "ru";
            var s = new GameSession
            {
                Id = Guid.NewGuid(),
                StartedAt = DateTime.UtcNow,
                Locale = loc,
                TurnsUntilLayer = Pacing.LayerInterval(1),
                HintsLeft = HintsPerGame
            };
            _db.GameSessions.Add(s);
            _db.SaveChanges();

            // Стартовое поле: несколько слоёв снизу, чтобы первый ход был осмысленным
            for (int i = 0; i < InitialLayers; i++) _spawner.TrySpawnLayer(s.Id);
            _resolver.ResolveAll(s.Id);
            // очки и «новости» за случайное сгорание при раскладке не засчитываем
            s.Score = 0;
            s.BurnedRowsTotal = 0;
            _db.BroadcastedLines.RemoveRange(_db.BroadcastedLines.Where(b => b.GameSessionId == s.Id));
            _db.SaveChanges();
            return Ok(new { sessionId = s.Id, locale = s.Locale, startTime = s.StartedAt });
        }

        [HttpGet("session/{id:guid}")]
        [Produces("application/json")]
        public IActionResult GetState([FromRoute] Guid id)
        {
            var s = _db.GameSessions.Include(x => x.Figures).Include(x => x.BroadcastedLines).FirstOrDefault(x => x.Id == id);
            if (s == null) return NotFound();
            _spawner.EnsureNextLayer(s);
            _db.SaveChanges();
            return Ok(StateDto(s));
        }

        private object StateDto(GameSession s)
        {
            int level = Pacing.Level(s.BurnedRowsTotal);
            return new
            {
                s.Id,
                s.StartedAt,
                s.EndedAt,
                s.Score,
                s.IsWin,
                s.Locale,
                s.IsBusy,
                s.TurnNumber,
                s.TurnsUntilLayer,
                layerInterval = Pacing.LayerInterval(level),
                level,
                headlines = s.BurnedRowsTotal,
                s.Streak,
                streakMultiplier = Scoring.StreakMultiplier(s.Streak + 1),
                s.HintsLeft,
                nextLayer = SpawnService.ParseLayer(s.NextLayer).Select(l => new { l.x, l.word }),
                figures = s.Figures.Select(f => new { f.Id, f.Word, f.HeadCoord, f.BlockCoords, f.IsFixed, f.Locale, f.PartOfSpeech, length = f.Word?.Length ?? 0 }),
                broadcast = s.BroadcastedLines
                    .OrderByDescending(b => b.SentAt)
                    .Take(50)
                    .Select(b => new { b.Id, b.Phrase, b.Reaction, b.SourceRow, b.WasWinMoment, b.SentAt, b.Score, b.IsSavedByUser,
                        bonuses = string.IsNullOrEmpty(b.Tags) ? Array.Empty<string>() : b.Tags.Split(',') })
            };
        }

        // ------------------------------ MOVE -------------------------------
        public sealed class MoveDto
        {
            public Guid FigureId { get; set; }
            public string Direction { get; set; } = string.Empty; // "left"|"right"
            public int Steps { get; set; } = 1;                   // >=1
            public bool Preview { get; set; } = false;            // true=только расчёт
        }

        [HttpPost("session/{id:guid}/move")]
        [Consumes("application/json")]
        [Produces("application/json")]
        public async Task<IActionResult> Move([FromRoute] Guid id, [FromBody] MoveDto dto)
        {
            if (!Request.HasJsonContentType())
                return BadRequest(new { error = "Content-Type must be application/json" });
            if (dto.FigureId == Guid.Empty)
                return BadRequest(new { error = "figureId is required" });
            if (!Enum.TryParse<MoveDirection>(dto.Direction, true, out var dir) || !Enum.IsDefined(dir))
                return BadRequest(new { error = "direction must be 'left' or 'right'" });

            using (await Grid.SessionLocks.Acquire(id))
            {
                var session = _db.GameSessions.FirstOrDefault(x => x.Id == id);
                if (session == null) return NotFound();
                if (session.EndedAt != null) return Conflict(new { error = "Session ended" });
                if (!_db.Figures.Any(f => f.GameSessionId == id && f.Id == dto.FigureId))
                    return NotFound(new { error = "figure_not_found" });

                var (allowed, path) = _moveService.ComputeFreeSteps(id, dto.FigureId, dir, Math.Max(1, dto.Steps));
                if (dto.Preview)
                    return Ok(new { allowedSteps = allowed, path, wouldBlock = allowed < dto.Steps });

                // Ход, который не сдвигает фигуру (стена/соседняя фигура), не тратит ход и не поднимает слой
                if (allowed == 0)
                    return Ok(new { success = false, performedSteps = 0, reason = "blocked", gameOver = false });

                int performed = 0;
                for (int i = 0; i < allowed; i++)
                {
                    if (!_moveService.Move(id, dto.FigureId, dir).Success) break;
                    performed++;
                }

                var summary = _orchestrator.ApplyAfterPlayerAction(id);
                var s = _db.GameSessions.First(x => x.Id == id);
                return Ok(new
                {
                    success = true,
                    performedSteps = performed,
                    summary.rowsBurned,
                    summary.cascades,
                    summary.scoreGained,
                    score = s.Score,
                    burned = summary.burned,
                    summary.layerRaised,
                    summary.milestone,
                    totalFigures = summary.totalFigures,
                    gameOver = summary.gameOver
                });
            }
        }

        // ------------------------------ HINT -------------------------------
        // Подсказка: лучший сдвиг (максимум сгоревших рядов). Ограничено HintsPerGame на партию.
        [HttpPost("session/{id:guid}/hint")]
        public async Task<IActionResult> Hint([FromRoute] Guid id)
        {
            using (await Grid.SessionLocks.Acquire(id))
            {
                var s = _db.GameSessions.Include(x => x.Figures).FirstOrDefault(x => x.Id == id);
                if (s == null) return NotFound();
                if (s.EndedAt != null) return Conflict(new { error = "Session ended" });
                if (s.HintsLeft <= 0) return Conflict(new { error = "no_hints_left", hintsLeft = 0 });

                var best = HintFinder.Best(s.Figures.ToList());
                if (best == null) return Ok(new { found = false, hintsLeft = s.HintsLeft });
                s.HintsLeft--;
                _db.SaveChanges();
                return Ok(new
                {
                    found = true,
                    best.figureId,
                    direction = best.direction < 0 ? "left" : "right",
                    best.steps,
                    best.rowsBurned,
                    hintsLeft = s.HintsLeft
                });
            }
        }

        // --------------------------- HEADLINES -----------------------------
        // Отметить заголовок как сохранённый игроком (избранное)
        [HttpPost("session/{id:guid}/headlines/{lineId:guid}/save")]
        public IActionResult SaveHeadline([FromRoute] Guid id, [FromRoute] Guid lineId, [FromQuery] bool saved = true)
        {
            var line = _db.BroadcastedLines.FirstOrDefault(b => b.Id == lineId && b.GameSessionId == id);
            if (line == null) return NotFound();
            line.IsSavedByUser = saved;
            line.IsViewed = true;
            _db.SaveChanges();
            return Ok(new { line.Id, line.IsSavedByUser });
        }

        // ------------------------------ END -------------------------------
        // Игрок может только сдаться; победа/поражение определяет сервер (параметр win больше не принимается)
        [HttpPost("session/{id:guid}/end")]
        public IActionResult End([FromRoute] Guid id)
        {
            var session = _db.GameSessions.FirstOrDefault(x => x.Id == id);
            if (session == null) return NotFound();
            if (session.EndedAt != null) return Conflict(new { error = "already_ended" });

            session.EndedAt = DateTime.UtcNow;
            session.IsWin = false;
            _db.SaveChanges();
            return Ok(new { ok = true, score = session.Score });
        }
    }

    internal static class HttpRequestJsonExtensions
    {
        public static bool HasJsonContentType(this HttpRequest req)
            => !string.IsNullOrEmpty(req.ContentType) && req.ContentType.StartsWith("application/json", StringComparison.OrdinalIgnoreCase);
    }
}
