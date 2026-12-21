# Kito — Agent Instructions

Free, local-first email client for macOS, Windows, and Linux (Electron 44 + React 19 + TypeScript + Tailwind v4).
All UI texts are written in English and wrapped in `t()` / `tp()` from `src/shared/i18n.ts`, with German and Polish translations in `src/shared/locales/de/*.ts` and `src/shared/locales/pl/*.ts` (verified via `npm run i18n:check`).

## Structure
- `src/core/` — mail engine (IMAP/SMTP, SQLite `node:sqlite`, AI, CalDAV calendar, sender logos)
- `src/main/` — Electron main process (`index.ts`, `backend.ts`)
- `src/preload/` — Electron preload bridge
- `src/renderer/src/` — React UI (`components/`, `views/`, `lib/`, `index.css` with theme tokens)
- `src/cli/` — `kito` CLI and MCP server
- `src/server/` — optional home server (`kito serve`) with mobile web UI
- `resources/` — brand icons, CLI wrappers, installer assets
- `scripts/` — build, icon, test, and macOS ad-hoc signing scripts

## Commands
- Typecheck: `npm run typecheck`
- i18n check: `npm run i18n:check`
- Build app + CLI: `npm run build`
- Build macOS DMG: `npm run dist:mac`
- Engine tests: run `npm run greenmail` in a separate terminal, then `npm test`

## Rules
- Use only theme tokens from `src/renderer/src/index.css` (`bg-surface`, `text-muted`, `text-accent`, etc.) for both light and dark modes.
- Never touch real user profiles (`~/Library/Application Support/Kito`, `%APPDATA%\Kito`, `~/.config/Kito`) or the system keychain during tests or demos: always use `KITO_HOME` / `OCTO_HOME` in a temporary directory and `OCTO_SECRETS=memory|file`.
- Follow Conventional Commits for commit messages.
