// 📄 Назначение: Чистые (без БД) правила игры: физика поля, генерация слоя, очки, темп, подсказка.
//    Всё здесь детерминировано относительно входа и покрыто юнит-тестами (tests/TelegramBlock.Tests).
// 📍 Путь: /api/Services/Engine.cs

using TelegramBlock.Entities;

namespace TelegramBlock.Logic
{
    public static class Board
    {
        public const int Cols = 11;
        public const int Rows = 17;

        // Опускаем фигуры, пока под ВСЕМИ клетками фигуры пусто (частичная опора удерживает слово).
        public static bool Drop(IList<Figure> figures)
        {
            bool movedAny = false;
            while (true)
            {
                var occ = new HashSet<string>(figures.SelectMany(f => f.BlockCoords));
                var fallers = figures.Where(f => f.BlockCoords.All(c =>
                {
                    var p = Grid.From(c);
                    return p.y > 1 && !occ.Contains(Grid.To((p.x, p.y - 1)));
                })).ToList();
                if (fallers.Count == 0) break;
                // Новый массив, а не правка на месте: EF не отслеживает изменения элементов массива
                foreach (var f in fallers)
                    f.BlockCoords = f.BlockCoords.Select(c => { var p = Grid.From(c); return Grid.To((p.x, p.y - 1)); }).ToArray();
                movedAny = true;
            }
            foreach (var f in figures)
            {
                f.HeadCoord = f.BlockCoords.First();
                f.IsFixed = GridPhysics.HasFullSupport(figures, f);
            }
            return movedAny;
        }

        public static List<int> FullRows(IEnumerable<Figure> figures)
        {
            var count = new int[Rows + 2];
            foreach (var c in figures.SelectMany(f => f.BlockCoords)) count[Grid.From(c).y]++;
            return Enumerable.Range(1, Rows).Where(y => count[y] >= Cols).ToList();
        }

        public static int MaxSteps(IEnumerable<Figure> figures, Figure fig, int dir)
        {
            var others = figures.Where(f => f.Id != fig.Id).SelectMany(f => f.BlockCoords).ToHashSet();
            var cells = fig.BlockCoords.Select(Grid.From).ToArray();
            int n = 0;
            while (true)
            {
                var next = cells.Select(p => (x: p.x + dir * (n + 1), p.y)).ToArray();
                if (next.Any(p => p.x < 1 || p.x > Cols || others.Contains(Grid.To(p)))) return n;
                n++;
            }
        }

        public static bool HasOverlap(IEnumerable<Figure> figures)
        {
            var seen = new HashSet<string>();
            return figures.SelectMany(f => f.BlockCoords).Any(c => !seen.Add(c));
        }

        public static IEnumerable<Figure> RowFigures(IEnumerable<Figure> figures, int y) =>
            figures.Where(f => f.BlockCoords.Any(c => Grid.From(c).y == y))
                   .OrderBy(f => f.BlockCoords.Min(c => Grid.From(c).x));
    }

    // Слот следующего слоя: слово и его позиция на нижней строке (хранится в сессии как JSON для превью)
    public record LayerSlot(int x, string word, string? pos, int? lexemeId);

    public static class LayerGenerator
    {
        // Новый слой разреженный: 4–7 из 11 клеток. Почти полный слой (7–9) сгорал «сам» и не давал игре смысла,
        // а при подъёме слоя каждый ход ещё и слишком быстро заполнял стакан.
        public const int MinFill = 4;
        public const int MaxFill = 7;

        // pick(len) → слово нужной длины или null, если такой длины нет в словаре
        public static List<LayerSlot> Generate(Random rnd, Func<int, (string word, string? pos, int? lexemeId)?> pick)
        {
            int target = rnd.Next(MinFill, MaxFill + 1);
            var used = new bool[Board.Cols + 1];
            var slots = new List<LayerSlot>();
            int filled = 0;
            for (int attempt = 0; attempt < 60 && filled < target; attempt++)
            {
                int room = target - filled;
                int len = PickLength(rnd, Math.Min(5, room));
                var spans = FreeSpans(used).Where(s => s.len >= len).ToList();
                if (spans.Count == 0) continue;
                var w = pick(len);
                if (w == null) continue;
                var span = spans[rnd.Next(spans.Count)];
                int x0 = rnd.Next(span.start, span.start + span.len - len + 1);
                for (int x = x0; x < x0 + len; x++) used[x] = true;
                slots.Add(new LayerSlot(x0, w.Value.word, w.Value.pos, w.Value.lexemeId));
                filled += len;
            }
            if (slots.Count == 0)
            {
                // словарь пуст — заглушка, чтобы игра не падала
                slots.Add(new LayerSlot(rnd.Next(1, Board.Cols - 1), "XX", null, null));
            }
            return slots.OrderBy(s => s.x).ToList();
        }

        // Длины 3–4 чаще, 1–2 реже: короткие слова нужны только чтобы закрывать узкие дырки
        private static readonly int[] LengthWeights = { 0, 1, 2, 4, 4, 3 };
        private static int PickLength(Random rnd, int maxLen)
        {
            int total = 0;
            for (int l = 1; l <= maxLen; l++) total += LengthWeights[l];
            int roll = rnd.Next(total);
            for (int l = 1; l <= maxLen; l++) { roll -= LengthWeights[l]; if (roll < 0) return l; }
            return maxLen;
        }

        private static IEnumerable<(int start, int len)> FreeSpans(bool[] used)
        {
            int x = 1;
            while (x <= Board.Cols)
            {
                while (x <= Board.Cols && used[x]) x++;
                int start = x;
                while (x <= Board.Cols && !used[x]) x++;
                if (x > start) yield return (start, x - start);
            }
        }
    }

    public record RowScore(int score, string[] bonuses);

    public static class Scoring
    {
        // Очки за один сгоревший ряд.
        // rowsInBatch — сколько рядов сгорело одновременно, cascade — номер волны каскада (1..), streak — ходов подряд со сгоранием (1..)
        public static RowScore ForRow(IReadOnlyList<(string word, string? pos)> words, int rowsInBatch, int cascade, int streak)
        {
            var bonuses = new List<string>();
            double s = 100;
            if (rowsInBatch > 1) { s += 20; bonuses.Add("multi"); }
            if (cascade > 1) { s += 50 * (cascade - 1); bonuses.Add("cascade"); }
            // «Связная» новость: есть подлежащее (существительное или местоимение) и сказуемое (глагол)
            bool hasSubject = words.Any(w => w.pos is "noun" or "pron"), hasVerb = words.Any(w => w.pos == "verb");
            if (hasSubject && hasVerb) { s += 50; bonuses.Add("coherent"); }
            if (words.Count <= 3) { s += 30; bonuses.Add("concise"); }
            int longWords = words.Count(w => w.word.Length >= 5);
            if (longWords > 0) { s += 10 * longWords; bonuses.Add("long"); }
            double mult = StreakMultiplier(streak);
            if (mult > 1) bonuses.Add("streak");
            return new RowScore((int)Math.Round(s * mult), bonuses.ToArray());
        }

        public static double StreakMultiplier(int streak) => 1 + 0.5 * Math.Clamp(streak - 1, 0, 4);
    }

    public static class Pacing
    {
        public const int RowsPerLevel = 5;
        public static int Level(int burnedRowsTotal) => 1 + burnedRowsTotal / RowsPerLevel;
        // Сколько ходов без сгорания до подъёма слоя. По умолчанию 1 — слой после каждого хода без сгорания
        // (иначе стакан почти всегда пуст). Альтернатива — 2: переменная окружения LAYER_EVERY_TURNS (1..5).
        public static int BaseInterval { get; set; } = ReadBaseInterval();
        public static int LayerInterval(int level) => Math.Clamp(BaseInterval, 1, 5);

        private static int ReadBaseInterval() => ParseInterval(Environment.GetEnvironmentVariable("LAYER_EVERY_TURNS"));
        public static int ParseInterval(string? raw) => int.TryParse(raw, out var n) ? Math.Clamp(n, 1, 5) : 1;
    }

    public record HintMove(Guid figureId, int direction, int steps, int rowsBurned);

    public static class HintFinder
    {
        // Перебор всех сдвигов: максимум сгоревших рядов, затем максимальная заполненность ряда, затем короче сдвиг
        public static HintMove? Best(IReadOnlyList<Figure> figures)
        {
            HintMove? best = null;
            (int rows, int fill, int steps) bestKey = (-1, -1, int.MaxValue);
            foreach (var fig in figures)
            {
                foreach (var dir in new[] { -1, 1 })
                {
                    int max = Board.MaxSteps(figures, fig, dir);
                    for (int steps = 1; steps <= max; steps++)
                    {
                        var sim = figures.Select(f => new Figure
                        {
                            Id = f.Id, Word = f.Word,
                            BlockCoords = f.Id == fig.Id
                                ? f.BlockCoords.Select(c => { var p = Grid.From(c); return Grid.To((p.x + dir * steps, p.y)); }).ToArray()
                                : f.BlockCoords.ToArray(),
                        }).ToList();
                        Board.Drop(sim);
                        int rows = Board.FullRows(sim).Count;
                        int fill = sim.SelectMany(f => f.BlockCoords).GroupBy(c => Grid.From(c).y).Select(g => g.Count()).DefaultIfEmpty(0).Max();
                        var key = (rows, fill, steps);
                        if (key.rows > bestKey.rows || (key.rows == bestKey.rows && (key.fill > bestKey.fill || (key.fill == bestKey.fill && key.steps < bestKey.steps))))
                        {
                            bestKey = key;
                            best = new HintMove(fig.Id, dir, steps, rows);
                        }
                    }
                }
            }
            return best;
        }
    }
}
