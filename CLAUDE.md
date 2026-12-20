# CLAUDE.md

Guidance for Claude Code (and humans) working in this repository.

## What this is

**Fake News / «Блок‑Башня»** — a word block puzzle. The board is 11×17 (columns `A..K`, rows `1..17`, row 1 is the bottom).
Each figure is a horizontal word (1–5 letters) taken from the lexeme dictionary. The player slides one figure left/right
per turn; then gravity, row burning (a full 11/11 row is removed) and, if nothing burned, a new layer rises from the
bottom (everything shifts up by one). A block reaching row 17 when a new layer must rise ends the game.
A burned row's words, read left to right, become a "breaking news" headline.

The game is **server-authoritative**: the UI only renders state and sends moves.

## Layout

- `api/` — ASP.NET Core Web API (`net9.0`), EF Core + PostgreSQL. Namespace root `TelegramBlock`.
  - `Controllers/GameController.cs` — `/game/session`, `/game/session/{id}`, `/move` (with `preview`), `/end`.
  - `Controllers/FiguresController.cs` — `/figures`, `/figures/spawn-layer`, plus `FigureSpawnService` (`ISpawnService`)
    and `GridMath` helpers.
  - `Services/GameLogicServices.cs` — `MoveService`, `BurnAndDropService` (gravity + burn + cascades),
    `TurnOrchestrator` (what happens after a move), `Grid`, `ScoreMath`, `GridPhysics`.
  - `Controllers/LexemesController.cs` — dictionary CRUD / bulk import (admin routes guarded by `X-Admin-Token`).
  - `Entities/`, `DbContext/`, `Migrations/` — EF model; `LexemeSeeder` seeds a tiny built-in ru/en list;
    the larger `lexemes_*.ndjson` files at the repo root are meant for `POST /lexemes/bulk`.
- `ui/` — Vite + React 18 + TypeScript + Tailwind, i18n (`ru`/`en`) via `react-i18next`.
  - `src/App.tsx` — the whole game screen (board, input, animations). `src/api/api.ts` is the API client in use
    (`client.ts`/`dto.ts` are legacy).
- `docs/` — backlog, roadmap, NFR, ADRs. `CHANGELOG.md` follows Keep a Changelog.

## Run

```bash
cp .env.example .env   # fill POSTGRES_* and ADMIN_TOKEN
./docker.bat up        # or: docker compose up --build
# UI http://localhost:8080 (nginx proxies /api/ → api:8081), Swagger http://localhost:8081/swagger
```

Without Docker: run PostgreSQL, set `POSTGRES_HOST/PORT/DB/USER/PASSWORD`, then
`ASPNETCORE_URLS=http://localhost:8081 dotnet run --project api -- migrate` (applies migrations + seeds lexemes), then
`cd ui && npm install && npm run dev` — the Vite dev server proxies `/api/*` to `VITE_DEV_API_TARGET`
(default `http://localhost:8081`), same as nginx in Docker.

## Checks

- API: `dotnet build api/TelegramBlock.csproj -c Release` (CI uses .NET 9).
- UI: `cd ui && npx tsc --noEmit && npm run build`.
- There are no automated tests yet; CI (`.github/workflows/ci.yml`) is a smoke build only.

## Conventions

- Comments and UI strings are mostly Russian; keep new UI strings in both `ui/src/i18n/ru.json` and `en.json`.
- Coordinates are strings like `"C7"`; use `Grid.From/To` (services) or `GridMath.Parse/ToCoord` (controllers).
- One player action = one turn. Never let the client commit a no-op or multiple turns for one gesture.
- EF pitfall: after `_db.Figures.Add(fig)` the figure is already in `session.Figures` (FK fixup) — don't add it twice.
  Replace `BlockCoords` with a new array instead of editing elements in place.
- Keep the game logic on the server; the client may predict (ghost preview) but must re-read state after a move.
- Update `CHANGELOG.md` under `[Unreleased]` for behaviour changes.
