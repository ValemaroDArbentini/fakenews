// 📄 Назначение: Заполнение словаря Lexemes: короткие служебные слова + словари Data/lexemes_{locale}.ndjson.
//    Идемпотентно: при каждом запуске с `migrate` добавляет только отсутствующие слова (существующие базы тоже пополнятся).
// 📍 Путь: /api/Entities/LexemeSeeder.cs
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TelegramBlock.DbContext;

namespace TelegramBlock.Entities
{
    public static class LexemeSeeder
    {
        public static readonly string[] Locales = { "ru", "en", "es" };

        // Короткие слова (1–2 буквы) нужны, чтобы закрывать узкие дырки в рядах — в ndjson их почти нет
        private static readonly Dictionary<string, (string Word, string Pos)[]> Builtin = new()
        {
            ["ru"] = new[] { ("Я","pron"), ("А","other"), ("И","other"), ("О","other"), ("В","other"), ("ДА","other"), ("НО","other"),
                             ("ОН","pron"), ("МЫ","pron"), ("ТЫ","pron"), ("ЁЖ","noun"), ("ЮГ","noun"), ("НЕТ","other"),
                             ("КОТ","noun"), ("ГАЗ","noun"), ("УХО","noun"), ("СПИ","verb"), ("СЛОН","noun"), ("КОНЬ","noun"),
                             ("ЖИВИ","verb"), ("БЕГИ","verb"), ("СПИРТ","noun"), ("МЕЧТА","noun"), ("ПИШИ","verb"), ("СМОТР","noun") },
            ["en"] = new[] { ("I","pron"), ("A","other"), ("OK","interj"), ("GO","verb"), ("UP","adv"), ("NO","other"), ("WE","pron"),
                             ("BE","verb"), ("CAT","noun"), ("DOG","noun"), ("RUN","verb"), ("WALK","verb"), ("BIRD","noun"),
                             ("DREAM","noun"), ("SMILE","noun"), ("WRITE","verb") },
            ["es"] = new[] { ("Y","other"), ("A","other"), ("O","other"), ("SÍ","other"), ("YO","pron"), ("NO","other"), ("VA","verb"),
                             ("ES","verb"), ("MAR","noun"), ("SOL","noun") },
        };

        private sealed record Row(string word, string? partOfSpeech, string? locale);

        public static async Task SeedAsync(GameDbContext db, string? dataDir = null)
        {
            dataDir ??= Path.Combine(AppContext.BaseDirectory, "Data");
            foreach (var locale in Locales)
            {
                var candidates = new List<(string Word, string Pos)>(Builtin.GetValueOrDefault(locale) ?? Array.Empty<(string, string)>());
                var file = Path.Combine(dataDir, $"lexemes_{locale}.ndjson");
                if (File.Exists(file))
                {
                    foreach (var line in await File.ReadAllLinesAsync(file))
                    {
                        if (string.IsNullOrWhiteSpace(line)) continue;
                        try
                        {
                            var r = JsonSerializer.Deserialize<Row>(line.Trim('\uFEFF'));
                            if (r?.word is { Length: > 0 }) candidates.Add((r.word, r.partOfSpeech ?? "noun"));
                        }
                        catch (JsonException) { /* битая строка — пропускаем */ }
                    }
                }

                var existing = (await db.Lexemes.Where(l => l.Locale == locale).ToListAsync())
                    .GroupBy(l => l.Word).ToDictionary(g => g.Key, g => g.First());
                var unique = candidates
                    .Select(c => (Word: c.Word.Trim().ToUpperInvariant(), c.Pos))
                    .Where(c => c.Word.Length is >= 1 and <= 5)
                    .GroupBy(c => c.Word).Select(g => g.First())
                    .ToList();
                var toAdd = unique
                    .Where(c => !existing.ContainsKey(c.Word))
                    .Select(c => new Lexeme { Word = c.Word, PartOfSpeech = c.Pos, Locale = locale })
                    .ToList();
                // Раньше местоимения/междометия хранились как "other" — уточняем часть речи у таких слов.
                // Слова с другой частью речи (например, изменённые через админку) не трогаем.
                int retagged = 0;
                foreach (var c in unique)
                {
                    if (c.Pos != "other" && existing.TryGetValue(c.Word, out var lx) && lx.PartOfSpeech == "other")
                    { lx.PartOfSpeech = c.Pos; retagged++; }
                }
                if (toAdd.Count > 0 || retagged > 0)
                {
                    db.Lexemes.AddRange(toAdd);
                    await db.SaveChangesAsync();
                    Console.WriteLine($"📚 Словарь {locale}: добавлено {toAdd.Count} слов, уточнена часть речи у {retagged}.");
                }
            }
        }
    }
}
