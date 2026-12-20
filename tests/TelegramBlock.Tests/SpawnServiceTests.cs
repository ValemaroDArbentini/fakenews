// Тесты сервиса подъёма слоя на EF InMemory: регрессия «фигура в списке дважды → наложение слов»
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using TelegramBlock.DbContext;
using TelegramBlock.Entities;
using TelegramBlock.Logic;
using Xunit;

namespace TelegramBlock.Tests;

public class SpawnServiceTests
{
    private static GameDbContext NewDb()
    {
        var opts = new DbContextOptionsBuilder<GameDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var db = new GameDbContext(opts);
        foreach (var w in new[] { ("Я", "other"), ("ДА", "other"), ("КОТ", "noun"), ("СПИ", "verb"), ("СЛОН", "noun"), ("ПИШИ", "verb"), ("МЕЧТА", "noun") })
            db.Lexemes.Add(new Lexeme { Word = w.Item1, PartOfSpeech = w.Item2, Locale = "ru" });
        db.SaveChanges();
        return db;
    }

    private static GameSession NewSession(GameDbContext db)
    {
        var s = new GameSession { Id = Guid.NewGuid(), StartedAt = DateTime.UtcNow, Locale = "ru", TurnsUntilLayer = 3 };
        db.GameSessions.Add(s);
        db.SaveChanges();
        return s;
    }

    [Fact]
    public void Spawning_layers_never_duplicates_or_overlaps_figures()
    {
        using var db = NewDb();
        var s = NewSession(db);
        var spawn = new SpawnService(db);
        var resolver = new BurnAndDropService(db, NullLogger<BurnAndDropService>.Instance);

        for (int i = 0; i < 6; i++)
        {
            spawn.TrySpawnLayer(s.Id);
            resolver.ResolveAll(s.Id);
            Assert.Equal(s.Figures.Count, s.Figures.Select(f => f.Id).Distinct().Count());
            Assert.False(Board.HasOverlap(s.Figures));
        }
    }

    [Fact]
    public void Next_layer_preview_is_what_actually_rises()
    {
        using var db = NewDb();
        var s = NewSession(db);
        var spawn = new SpawnService(db);
        var preview = spawn.EnsureNextLayer(s);

        var outcome = spawn.TrySpawnLayer(s.Id);

        var risen = outcome.AddedFigures.OrderBy(f => Grid.From(f.HeadCoord).x)
            .Select(f => (Grid.From(f.HeadCoord).x, f.Word)).ToList();
        Assert.Equal(preview.Select(p => (p.x, p.word)).ToList(), risen);
        Assert.NotNull(s.NextLayer); // сразу готов следующий
    }

    [Fact]
    public void Full_board_means_game_over()
    {
        using var db = NewDb();
        var s = NewSession(db);
        db.Figures.Add(new Figure { Id = Guid.NewGuid(), GameSessionId = s.Id, Word = "Я", Length = 1, HeadCoord = "A17", BlockCoords = new[] { "A17" } });
        db.SaveChanges();
        Assert.True(new SpawnService(db).TrySpawnLayer(s.Id).GameOver);
    }

    [Fact]
    public void Layer_rises_only_after_interval_without_burns()
    {
        using var db = NewDb();
        var s = NewSession(db);
        var spawn = new SpawnService(db);
        // стартовое поле, чтобы не срабатывал порог «меньше 4 фигур»
        for (int i = 0; i < 3; i++) spawn.TrySpawnLayer(s.Id);
        var resolver = new BurnAndDropService(db, NullLogger<BurnAndDropService>.Instance);
        resolver.ResolveAll(s.Id);
        s.TurnsUntilLayer = 3;
        db.SaveChanges();
        var orch = new TurnOrchestrator(resolver, spawn, db, NullLogger<TurnOrchestrator>.Instance);

        var raised = new List<bool>();
        for (int i = 0; i < 3; i++) raised.Add(orch.ApplyAfterPlayerAction(s.Id).layerRaised);

        Assert.Equal(new[] { false, false, true }, raised);
        Assert.Equal(Pacing.LayerInterval(Pacing.Level(s.BurnedRowsTotal)), s.TurnsUntilLayer);
    }
}
