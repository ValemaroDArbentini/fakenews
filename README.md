# 🧱 Fake News Game (Delirium TV News)

![CI](https://github.com/ValemaroDArbentini/fakenews/actions/workflows/ci.yml/badge.svg)

**Fake News Game** is a compact browser word puzzle built with C# (.NET 9), React, PostgreSQL and Docker —
a personal pet project combining fun gameplay, visual humour and clean architecture.

## 🎯 How to play

- The board is a glass of **11 × 17** cells. Each block is a real word (noun or verb, 1–5 letters).
- Each turn you **slide one word left or right** (drag it, or select it and use ◀ ▶ then **Move**).
- Words fall while every letter is unsupported; a word resting on at least one letter stays.
- A row filled **11/11 burns**, and its words, read left to right, go on air as a breaking headline:

  > 🗞️ BREAKING: СПИРТ ГАЗ УХО — *они там совсем поехали?*

- After every turn without a burn a **new, sparse layer** (4–7 of 11 cells) rises from the bottom (you can see it under the board).
  Set `LAYER_EVERY_TURNS=2` in `.env` for a calmer pace (a layer every second turn without a burn).
- If a layer has to rise while a word touches the top row, the game is over.
- 3 **hints** per game show the best move.

### Scoring (per burned row)

| What | Points |
|---|---|
| Burned row | 100 |
| Several rows in one wave | +20 |
| Cascade (wave N after the first) | +50 × (N − 1) |
| Coherent headline (has a noun and a verb) | +50 |
| Concise headline (≤ 3 words) | +30 |
| Each 5-letter word | +10 |
| Streak (turns in a row with a burn) | ×1.5, ×2 … up to ×3 |

## 🧠 Design highlights

- **Backend:** ASP.NET Core Web API, PostgreSQL, EF Core. Game rules are server-authoritative and live in a pure,
  unit-tested engine (`api/Services/Engine.cs`).
- **Frontend:** Vite + React + TailwindCSS, i18n (ru / en / es), light/dark theme, keyboard and touch controls,
  Telegram Mini App support (theme, back button, haptics, share).
- **Content:** dictionaries in `api/Data/lexemes_{ru,en,es}.ndjson`, seeded automatically on start.
- **Persistence:** sessions, burn events, headlines (with "saved" flag).

## 🧪 Run locally (Windows / macOS / Linux)

Requirements: [Docker Desktop](https://www.docker.com/products/docker-desktop/) and Git.

```bash
git clone https://github.com/ValemaroDArbentini/fakenews.git
cd fakenews
cp .env.example .env        # Windows: copy .env.example .env  — then change the passwords
docker compose up --build -d
```

On Windows you can also run `docker.bat` (menu) or `docker.bat up`.

- Game: http://localhost:8080
- API / Swagger: http://localhost:8081/swagger
- Logs: `docker compose logs -f api` · Stop: `docker compose down` · Wipe DB: `docker compose down -v`

### Development without Docker

```bash
# PostgreSQL running locally, POSTGRES_* variables set
ASPNETCORE_URLS=http://localhost:8081 dotnet run --project api -- migrate
cd ui && npm install && npm run dev      # http://localhost:5173, /api is proxied to :8081
dotnet test tests/TelegramBlock.Tests    # engine unit tests
```

Keyboard: ← → shift · Enter/Space move · ↑/Tab next word · H hint · B broadcast · Esc pause.

## ❤️ About

This is a personal project I've spent several months crafting during evenings and weekends.
I hope you find it interesting, insightful, or at least amusing.

– Valemaro d'Arbentini
