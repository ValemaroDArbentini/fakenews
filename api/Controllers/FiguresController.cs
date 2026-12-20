// 📄 Назначение: Отладочные эндпоинты фигур. Подъём слоя вручную — только для админа (иначе игрок может «накрутить» поле).
// 📍 Путь: /api/Controllers/FiguresController.cs

using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TelegramBlock.DbContext;
using TelegramBlock.Filters;
using TelegramBlock.Logic;

namespace TelegramBlock.Controllers
{
    [ApiController]
    [Route("game/session/{sessionId:guid}/figures")]
    public class FiguresController : ControllerBase
    {
        private readonly GameDbContext _db;
        private readonly ISpawnService _spawn;

        public FiguresController(GameDbContext db, ISpawnService spawn) { _db = db; _spawn = spawn; }

        [HttpGet]
        public IActionResult List(Guid sessionId)
        {
            var session = _db.GameSessions.Include(s => s.Figures).FirstOrDefault(s => s.Id == sessionId);
            if (session == null) return NotFound("Session not found.");
            return Ok(session.Figures.Select(f => new { f.Id, f.Word, f.Length, f.HeadCoord, f.BlockCoords, f.IsFixed, f.Locale, f.PartOfSpeech }));
        }

        [HttpPost("spawn-layer")]
        [AdminToken]
        public IActionResult SpawnLayer(Guid sessionId)
        {
            SpawnOutcome result;
            try { result = _spawn.TrySpawnLayer(sessionId); }
            catch (KeyNotFoundException) { return NotFound("Session not found."); }

            if (result.GameOver)
                return Conflict(new { gameOver = true, reason = "Board overflow: adding a new layer would exceed Y=17.", height = 17 });

            return Ok(new
            {
                gameOver = false,
                added = result.AddedFigures.Select(f => new { f.Id, f.Word, f.Length, f.HeadCoord, f.BlockCoords }),
                totalFigures = result.TotalFigures
            });
        }
    }
}
