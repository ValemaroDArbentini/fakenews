# CLAUDE.md

Guidance for Claude Code (and humans) working in this repository.

## What this is

**Fake News / «Блок‑Башня»** — a word block puzzle. The board is 11×17 (columns `A..K`, rows `1..17`, row 1 is the bottom).
Each figure is a horizontal word (1–5 letters) taken from the lexeme dictionary. The player slides one figure left/right
per turn; then gravity, row burning (a full 11/11 row is removed). After `TurnsUntilLayer` turns without a burn
(`LAYER_EVERY_TURNS`, default 1 = every turn; level = 1 + burned rows / 5 only drives milestones) a pre-generated layer (`GameSession.NextLayer`, shown as a
preview) rises from the bottom. A block on row 17 when a layer must rise ends the game.
A burned row's words, read left to right, become a "breaking news" headline (`BroadcastedLine`) with bonuses.

The game is **server-authoritative**: the UI only renders state and sends moves.

## Layout

- `api/` — ASP.NET Core Web API (`net9.0`), EF Core + PostgreSQL. Namespace root `TelegramBlock`.
  - `Controllers/GameController.cs` — `/game/session`, `/game/session/{id}`, `/move` (with `preview`), `/hint`,
    `/headlines/{id}/save`, `/end`.
  - `Controllers/FiguresController.cs` — debug `/figures`; `/figures/spawn-layer` is admin-only.
  - `Services/Engine.cs` — **pure rules, no DB**: `Board` (gravity, full rows), `LayerGenerator`, `Scoring`, `Pacing`,
    `HintFinder`. Put new rules here and cover them in `tests/TelegramBlock.Tests`.
  - `Services/GameLogicServices.cs` — `MoveService`, `BurnAndDropService`, `TurnOrchestrator`, `Grid`, `Headlines`.
  - `Services/SpawnService.cs` — layer rise + next-layer generation (POS-weighted word choice).
  - `Controllers/LexemesController.cs` — dictionary CRUD / bulk import (admin routes guarded by `X-Admin-Token`).
  - `Entities/`, `DbContext/`, `Migrations/` — EF model; `LexemeSeeder` upserts short built-in words plus
    `api/Data/lexemes_{ru,en,es}.ndjson` on every `migrate` start.
- `ui/` — Vite + React 18 + TypeScript + Tailwind (`darkMode: 'class'`), i18n `ru`/`en`/`es` via `react-i18next`.
  - `src/App.tsx` — game state and input; `components/Board.tsx` renders words as absolutely positioned plates keyed
    by figure id, so moves/falls/rises animate via CSS transitions. `src/api/api.ts` — typed API client.
  - `src/lib/telegram.ts` — Telegram Mini App glue (loaded only inside Telegram); `src/lib/settings.ts` — theme, saved headlines.
- `docs/` — backlog, roadmap, NFR, ADRs. `CHANGELOG.md` follows Keep a Changelog.

## Run

```bash
cp .env.example .env   # fill POSTGRES_* and ADMIN_TOKEN
./docker.bat up        # or: docker compose up --build
# UI http://localhost:8080 (nginx proxies /api/ → api:8081), Swagger http://localhost:8081/swagger
```

On Windows `docker.bat` (menu, or `docker.bat up|down|logs|status|reset`) wraps the same commands.

Without Docker: run PostgreSQL, set `POSTGRES_HOST/PORT/DB/USER/PASSWORD`, then
`ASPNETCORE_URLS=http://localhost:8081 dotnet run --project api -- migrate` (applies migrations + seeds lexemes), then
`cd ui && npm install && npm run dev` — the Vite dev server proxies `/api/*` to `VITE_DEV_API_TARGET`
(default `http://localhost:8081`), same as nginx in Docker.

## Checks

- API: `dotnet build api/TelegramBlock.csproj -c Release` (CI uses .NET 9).
- Tests: `dotnet test tests/TelegramBlock.Tests` (xUnit; engine + spawn/orchestrator on EF InMemory).
- UI: `cd ui && npx tsc --noEmit && npm run build`.
- Schema changes need an EF migration in `api/Migrations` (`dotnet ef migrations add <Name>` in `api/`).

## Conventions

- Comments and UI strings are mostly Russian; keep new UI strings in `ui/src/i18n/ru.json`, `en.json` and `es.json`.
- Coordinates are strings like `"C7"`; use `Grid.From/To` (services) or `GridMath.Parse/ToCoord` (controllers).
- One player action = one turn. Never let the client commit a no-op or multiple turns for one gesture.
- EF pitfall: after `_db.Figures.Add(fig)` the figure is already in `session.Figures` (FK fixup) — don't add it twice.
  Replace `BlockCoords` with a new array instead of editing elements in place.
- Keep the game logic on the server; the client may predict (ghost preview) but must re-read state after a move.
- Update `CHANGELOG.md` under `[Unreleased]` for behaviour changes.
