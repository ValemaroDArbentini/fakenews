// Юнит-тесты чистых правил игры (без БД)
using TelegramBlock.Entities;
using TelegramBlock.Logic;
using Xunit;

namespace TelegramBlock.Tests;

public class EngineTests
{
    private static Figure Fig(string word, int x, int y) => new()
    {
        Id = Guid.NewGuid(), Word = word, Length = word.Length,
        BlockCoords = Enumerable.Range(0, word.Length).Select(i => Grid.To((x + i, y))).ToArray(),
        HeadCoord = Grid.To((x, y))
    };

    [Fact]
    public void Drop_falls_to_floor_and_partial_support_holds()
    {
        var floor = Fig("КОТ", 1, 1);
        var hanging = Fig("СЛОН", 3, 2);   // C2..F2: под C — опора (C1), остальное пусто → держится
        var flying = Fig("ГАЗ", 8, 5);     // ничего под ним → падает на дно
        var figs = new List<Figure> { floor, hanging, flying };

        Board.Drop(figs);

        Assert.Equal(new[] { "C2", "D2", "E2", "F2" }, hanging.BlockCoords);
        Assert.Equal(new[] { "H1", "I1", "J1" }, flying.BlockCoords);
        Assert.False(Board.HasOverlap(figs));
    }

    [Fact]
    public void Drop_stacks_without_overlap()
    {
        var a = Fig("АБВ", 1, 4);
        var b = Fig("ГДЕ", 1, 7);
        var figs = new List<Figure> { b, a };
        Board.Drop(figs);
        Assert.Equal(new[] { "A1", "B1", "C1" }, a.BlockCoords);
        Assert.Equal(new[] { "A2", "B2", "C2" }, b.BlockCoords);
    }

    [Fact]
    public void FullRows_requires_all_eleven_cells()
    {
        var figs = new List<Figure> { Fig("СПИРТ", 1, 1), Fig("МЕЧТА", 6, 1) };
        Assert.Empty(Board.FullRows(figs));
        figs.Add(Fig("Я", 11, 1));
        Assert.Equal(new[] { 1 }, Board.FullRows(figs));
    }

    [Fact]
    public void MaxSteps_respects_walls_and_neighbours()
    {
        var a = Fig("КОТ", 3, 1);
        var b = Fig("ДА", 9, 1);
        var figs = new List<Figure> { a, b };
        Assert.Equal(2, Board.MaxSteps(figs, a, -1));
        Assert.Equal(3, Board.MaxSteps(figs, a, 1));
        Assert.Equal(1, Board.MaxSteps(figs, b, 1));
    }

    [Fact]
    public void LayerGenerator_is_sparse_without_overlap()
    {
        for (int seed = 0; seed < 500; seed++)
        {
            var rnd = new Random(seed);
            var layer = LayerGenerator.Generate(rnd, len => (new string('Ж', len), "noun", null));
            var cells = layer.SelectMany(s => Enumerable.Range(s.x, s.word.Length)).ToList();
            Assert.Equal(cells.Count, cells.Distinct().Count());
            Assert.All(cells, x => Assert.InRange(x, 1, Board.Cols));
            Assert.InRange(cells.Count, LayerGenerator.MinFill - 2, LayerGenerator.MaxFill);
            Assert.True(Board.Cols - cells.Count >= 4, "в новом слое минимум 4 пустые клетки");
        }
    }

    [Fact]
    public void LayerGenerator_skips_missing_lengths()
    {
        var layer = LayerGenerator.Generate(new Random(1), len => len == 3 ? ("КОТ", "noun", null) : null);
        Assert.All(layer, s => Assert.Equal(3, s.word.Length));
    }

    [Fact]
    public void Scoring_bonuses()
    {
        var plain = Scoring.ForRow(new[] { ("А", "other"), ("Я", "other"), ("О", "other"), ("И", "other") }, 1, 1, 1);
        Assert.Equal(100, plain.score);
        Assert.Empty(plain.bonuses);

        var rich = Scoring.ForRow(new[] { ("СПИРТ", "noun"), ("ПИШИ", "verb"), ("ДА", "other") }, 1, 1, 1);
        Assert.Equal(100 + 50 + 30 + 10, rich.score);
        Assert.Contains("coherent", rich.bonuses);
        Assert.Contains("concise", rich.bonuses);
        Assert.Contains("long", rich.bonuses);

        // местоимение тоже годится как подлежащее: «ОН УКРАЛ ЛУНУ»
        var pron = Scoring.ForRow(new[] { ("ОН", "pron"), ("ВРАЛ", "verb"), ("ВЧЕРА", "adv") }, 1, 1, 1);
        Assert.Contains("coherent", pron.bonuses);
        var noSubject = Scoring.ForRow(new[] { ("УВЫ", "interj"), ("ВРАЛ", "verb"), ("ВЧЕРА", "adv") }, 1, 1, 1);
        Assert.DoesNotContain("coherent", noSubject.bonuses);

        var streak = Scoring.ForRow(new[] { ("А", "other"), ("Я", "other"), ("О", "other"), ("И", "other") }, 1, 1, 3);
        Assert.Equal(200, streak.score);
        Assert.Contains("streak", streak.bonuses);

        var cascade = Scoring.ForRow(new[] { ("А", "other"), ("Я", "other"), ("О", "other"), ("И", "other") }, 2, 2, 1);
        Assert.Equal(100 + 20 + 50, cascade.score);
    }

    [Fact]
    public void Pacing_layer_every_turn_by_default_and_configurable()
    {
        Assert.Equal(1, Pacing.LayerInterval(1));   // LAYER_EVERY_TURNS не задан → каждый ход
        Assert.Equal(1, Pacing.LayerInterval(50));
        Assert.Equal(1, Pacing.ParseInterval(null));
        Assert.Equal(1, Pacing.ParseInterval("abc"));
        Assert.Equal(2, Pacing.ParseInterval("2"));
        Assert.Equal(5, Pacing.ParseInterval("99"));
        Assert.Equal(1, Pacing.ParseInterval("0"));
        Assert.Equal(1, Pacing.Level(4));
        Assert.Equal(2, Pacing.Level(5));
    }

    [Fact]
    public void HintFinder_finds_row_completing_move()
    {
        // Ряд 1: A..E и G..K заняты, дырка F1; «Я» лежит на K2. Сгорание даёт, например, сдвиг «МЕЧТА» влево на 1
        // («Я» падает в K1) или сдвиг «Я» влево на 5 (падает в F1). Подсказка выбирает сгорание с кратчайшим сдвигом.
        var figs = new List<Figure> { Fig("СПИРТ", 1, 1), Fig("МЕЧТА", 7, 1), Fig("Я", 11, 2) };
        var hint = HintFinder.Best(figs);
        Assert.NotNull(hint);
        Assert.Equal(1, hint!.rowsBurned);
        Assert.Equal(1, hint.steps);
        Assert.Equal(-1, hint.direction);
    }
}
