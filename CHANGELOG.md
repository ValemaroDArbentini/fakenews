# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) (`v0.x.y` while in demo).

---

## [Unreleased]
### Added (UI «Ночной эфир»)
- New look: night TV studio (dark) / morning paper (light) themes, board as a glowing studio monitor, words as glossy
  type blocks coloured by length, LIVE/BREAKING chyron with a scrolling ticker of past headlines.
- Juice: a burned row flashes, its letters fly out as shards, a BREAKING chyron with the headline slides in, `+score`
  pops up; big shouts (Breaking! / Double issue! / Exclusive ×n), screen shake by rows/cascades, count-up score,
  landing squash for falling words, bouncy layer rise, red siren in the danger zone, newspaper confetti on milestones.
- Synthesised WebAudio sounds (no files) with an on/off toggle in Pause.
- Game over screen is a newspaper front page (circulation, stories, turns, best headlines, «One more issue!»).
- Self-hosted fonts via `@fontsource` (Unbounded, PT Serif, Rubik Mono One), Cyrillic included.

### Added (dictionary)
- Richer dictionaries so headlines read like sentences: pronouns, verbs in past/present/future and infinitive,
  adverbs, interjections, adjectives and function words (ru ~500, en ~380, es ~320 words; was ~100 each).
  New parts of speech `pron`, `adv`, `interj`; layer word choice is weighted
  noun 0.30 / verb 0.30 / pron 0.12 / adj 0.10 / adv 0.10 / interj 0.04 / other 0.04.
- The seeder re-tags existing words stored as `other` (e.g. `Я`, `МЫ`, `OK`) with their new part of speech.

### Changed
- The "coherent" bonus counts a pronoun as the subject too (pronoun/noun + verb).
- A layer rises again after **every** turn without a burn (3 → 2 → 1 pacing left the glass almost empty).
  `LAYER_EVERY_TURNS=2` in `.env` gives a layer every second turn without a burn.
- New layers are sparse: 4–7 of 11 cells filled (was 7–9, which nearly completed the row by itself).

### Added (gameplay v2)
- Layer pacing: a layer rises after 3 → 2 → 1 turns without a burn (level = every 5 headlines); counter and
  **next-layer preview** under the board. Layers keep 2–4 gaps, word lengths weighted towards 3–4 letters.
- Scoring bonuses: coherent (noun + verb), concise (≤3 words), long words, cascades, burn streaks (up to ×3).
- Hints (3 per game, `POST /game/session/{id}/hint`), milestones (new level, cascade) with a win dialog.
- Headlines: "On air" drawer with this game's headlines and saved ones, save (☆) and share (Telegram / Web Share / clipboard).
- Dictionaries `api/Data/lexemes_{ru,en,es}.ndjson` (~110 words per language) seeded automatically, POS-weighted choice.
- UI: animated moves/falls/rises, Telegram Mini App support (theme, BackButton, haptics), dark theme,
  language switcher (ru/en/es), accessibility (live announcements, labels, better disabled contrast).
- Engine unit tests (`tests/TelegramBlock.Tests`) run in CI.

### Changed
- `POST /figures/spawn-layer` requires `X-Admin-Token`; `POST /end` no longer accepts `win` from the client.
- Removed duplicate grid helpers and unused UI files (`client.ts`, `dto.ts`, `Grid.tsx`, `ToastEvent.tsx`, `lib/types.ts`).

### Fixed
- `docker.bat` was corrupted (escaped characters) and did not run; `.env.example` lacked `POSTGRES_*`;
  the API used the host `POSTGRES_PORT` inside the docker network.

### Fixed
- Figures were added twice to the session's list on spawn, so layers lifted/fell twice and words overlapped on the board.
- Game over is now recorded (`EndedAt`) and returned by `/move`; previously the game never ended.
- A move that cannot shift the word (wall/neighbour) no longer costs a turn or raises a new layer.
- UI: arrow buttons no longer fire a committed move every 90 ms while held (each one raised a layer).
- UI: burn/landing animations referenced keyframes that did not exist; TypeScript error in `App.tsx`.

### Added
- Burned rows become headlines (`BroadcastedLine`) with a reaction; `/move` returns `burned` and total `score`.
- Sessions start with 3 layers; `POST /game/session?locale=ru|en`.
- Moves are serialised per session (`SessionLocks`).
- UI: plan-then-commit controls (◀ ▶ + «Ход», drag with ghost preview, keyboard ← → Enter ↑/Tab Esc),
  headline ticker, game-over and pause dialogs with rules, danger highlight near the top, onboarding hint,
  resume of an unfinished game after reload, responsive cell size for phones, Vite dev proxy for `/api`.

### Planned
- v0.2 Scoring & Content, v0.3 Persistence & Leaderboard, v0.4 AWS Demo (on request), v0.5 Telegram Mini App.

---

## [0.1.2] – 2025‑09‑28
### Changed
- CI workflow refined for stable builds and correct api/ui paths.

### Fixed
- Minor hardening in FiguresController and LexemesController.
- Small UI polish in App.tsx and Grid.tsx.

---

## [0.1.1] – 2025‑09‑27
### Added
- **CI:** `.github/workflows/ci.yml` — build-only pipeline (backend .NET, frontend Node, Docker build, artifact upload).
- **Docs (product/architecture):** `docs/BACKLOG.md`, `docs/ROADMAP.md`, `docs/NFR.md`, `docs/Testing.md`, `SECURITY.md`, `docs/Contributing.md`.
- **ADRs:** `docs/adr/adr_001_database_choice.md` (PostgreSQL), `docs/adr/adr_002_deployment_target.md` (API→ECS Fargate, UI→S3+CloudFront).
- **A/B Plan:** `docs/A-B_testing.md`.
- **Seed dictionaries:** `lexemes_ru.ndjson`, `lexemes_en.ndjson`, `lexemes_es.ndjson`.

### Changed
- **API:** `LexemesController.cs` — refined dictionary import endpoints (validation, status codes, errors).
- **Auth:** `AdminTokenAttribute.cs` — admin-gated actions (moderation, import).
- **Runtime:** `Program.cs`, `docker-compose.yml` — minor adjustments for local/dev parity.
- **README:** updated with current setup and references.
- **.env.example:** refreshed variables for local/dev.
- **UI:** `ui/src/App.tsx` — small improvements.

### Fixed
- Minor edge cases in import flow and error handling.

---

## [0.1.0] – 2025‑09‑16
### Added
- First public commit/push with **working demo**: backend API + frontend UI.
- Docker setup and local compose for dev/testing.
- Initial endpoints and UI interactions implemented (pre‑Git development and debugging were local).

### Notes
- Architectural demo positioning; public AWS link available on request only.

---

## Legend
- **Added** for new features.
- **Changed** for changes in existing functionality.
- **Deprecated** for soon‑to‑be removed features.
- **Removed** for now removed features.
- **Fixed** for any bug fixes.
- **Security** in case of vulnerabilities.

