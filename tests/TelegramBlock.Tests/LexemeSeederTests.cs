// Тесты словаря: файлы Data/lexemes_*.ndjson корректны, сидер уточняет часть речи у старых слов "other"
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TelegramBlock.DbContext;
using TelegramBlock.Entities;
using Xunit;

namespace TelegramBlock.Tests;

public class LexemeSeederTests
{
    private static readonly HashSet<string> KnownPos = new() { "noun", "verb", "pron", "adj", "adv", "interj", "other" };

    private static string DataDir()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir != null && !Directory.Exists(Path.Combine(dir.FullName, "api", "Data"))) dir = dir.Parent;
        return dir == null ? Path.Combine(AppContext.BaseDirectory, "Data") : Path.Combine(dir.FullName, "api", "Data");
    }

    [Theory]
    [InlineData("ru")]
    [InlineData("en")]
    [InlineData("es")]
    public void Dictionary_files_are_valid_and_cover_parts_of_speech(string locale)
    {
        var rows = File.ReadAllLines(Path.Combine(DataDir(), $"lexemes_{locale}.ndjson"))
            .Where(l => !string.IsNullOrWhiteSpace(l))
            .Select(l => JsonDocument.Parse(l.Trim('\uFEFF')).RootElement)
            .Select(e => (word: e.GetProperty("word").GetString()!, pos: e.GetProperty("partOfSpeech").GetString()!))
            .ToList();

        Assert.All(rows, r => Assert.InRange(r.word.Length, 1, 5));
        Assert.All(rows, r => Assert.Contains(r.pos, KnownPos));
        Assert.All(rows, r => Assert.True(r.word.All(char.IsLetter), r.word));
        Assert.Equal(rows.Count, rows.Select(r => r.word).Distinct().Count());
        foreach (var pos in new[] { "pron", "verb", "adv", "interj" })
            Assert.True(rows.Count(r => r.pos == pos) >= 20, $"{locale}: мало слов с частью речи {pos}");
    }

    [Fact]
    public async Task Seeder_retags_old_other_words_and_keeps_custom_ones()
    {
        var opts = new DbContextOptionsBuilder<GameDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        using var db = new GameDbContext(opts);
        db.Lexemes.Add(new Lexeme { Word = "ОН", PartOfSpeech = "other", Locale = "ru" });   // старая разметка
        db.Lexemes.Add(new Lexeme { Word = "УРА", PartOfSpeech = "noun", Locale = "ru" });   // правка из админки
        db.SaveChanges();

        await LexemeSeeder.SeedAsync(db, DataDir());

        var ru = db.Lexemes.Where(l => l.Locale == "ru").ToList();
        Assert.Equal("pron", ru.Single(l => l.Word == "ОН").PartOfSpeech);
        Assert.Equal("noun", ru.Single(l => l.Word == "УРА").PartOfSpeech);
        Assert.Contains(ru, l => l.Word == "БУДЕТ" && l.PartOfSpeech == "verb");
        Assert.Equal(ru.Count, ru.Select(l => l.Word).Distinct().Count());
    }
}
