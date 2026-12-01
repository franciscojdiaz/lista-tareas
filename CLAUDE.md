# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Course project (Máster Ingeniería de Software, CodeCripto): a task-list CRUD that serves as the base pattern for later projects in the course. Keep user-facing text, docs and commit messages in Spanish to match the README and git history (Conventional Commits style, e.g. `docs(readme): ...`).

Stack: Next.js 16 (App Router, Turbopack, `cacheComponents: true`), React 19, Tailwind CSS 4, TypeScript, MongoDB via the **native driver** (`mongodb` package) — explicitly no Mongoose or other ORM. See `AGENTS.md`: this Next.js version differs from older ones; read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.

## Commands

Node ≥ 20.9 for the app, ≥ 20.19 for the tests (Vite 8 via Vitest 4). MongoDB must be running at `mongodb://localhost:27017` (local Docker container `mongo`):

```bash
docker run -d --name mongo -p 27017:27017 -v mongo-data:/data/db mongo:7   # first time
docker start mongo                                                          # afterwards
cp .env.example .env.local   # MONGODB_URI, MONGODB_DB (default lista-tareas)
```

```bash
npm run dev          # http://localhost:3000
npm run build        # production build (also type-checks)
npm run lint         # ESLint
npx tsc --noEmit     # type check (needs a prior build/typegen for Next's global types)
npm test             # Vitest, all projects
npm run test:watch
npx vitest run tests/api/tasks.test.ts            # single file
npx vitest run -t "404"                           # tests whose name matches
npx vitest run --project unit --project components   # tests that don't need MongoDB
```

Vitest (`vitest.config.mts`) has three projects: `unit` (node, `tests/unit`), `api` (node, `tests/api`, runs route handlers against the real MongoDB in database `lista-tareas-test`, never the dev database; files run serially) and `components` (jsdom, `tests/components`, `fetch` stubbed with an in-memory fake API from `tests/helpers/fake-api.ts`; `tests/setup/dom.ts` mocks `next/navigation` and `matchMedia` and resets cookies, localStorage and `<html>` classes after each test). API tests mock `next/server`'s `connection()`, which throws outside a Next request scope. Vitest is pinned to 4.x because 5.x requires `@types/node` ≥22.

## Architecture

Request flow: `TaskList`/`TaskItem` → `useTasks` hook → `lib/tasks-api.ts` (browser `fetch` client) → route handlers in `app/api/tasks/` → `lib/tasks-repository.ts` → `lib/mongodb.ts`.

- `lib/mongodb.ts` — singleton `MongoClient` promise, cached on `globalThis` in development so hot reloads don't open new connections; a failed connection is not cached.
- `lib/types.ts` — `TaskDocument` (DB: `ObjectId`, `Date`) vs `Task` (client: all strings). `_id` is serialized to string in the repository.
- `lib/task-validation.ts` — pure validation (whitelist `title`/`completed`, `TITLE_MAX_LENGTH = 200`), shared by client and server. Must stay free of server imports.
- `lib/tasks-repository.ts` — server-only data access. `parseTaskId` requires 24 hex chars (stricter than `ObjectId.isValid`) → 400; missing docs → 404. `updateTask` rebuilds `$set` field by field as defense against operator injection.
- `lib/http.ts` — `readJsonBody` (415 unless `application/json`, 413 above 4 KiB including chunked bodies, 400 on bad JSON) and `jsonError(error, status, code)`. Route handlers use it for every body; 500s return a generic message and log details server-side.
- Error contract: every API error is `{ error, code }` (`lib/api-errors.ts`). `error` is always Spanish (`API_MESSAGE_LOCALE`); clients translate by the stable `code`. Adding a code means updating `API_ERROR_CODES` and both dictionaries (`errors.api` uses `satisfies Record<ApiErrorCode, string>`).
- Route handlers: `params` is a Promise (`await params`); `GET /api/tasks` calls `await connection()` so it isn't prerendered under `cacheComponents`. `DELETE` returns 204.
- `app/components/useTasks.ts` — client state and API calls via a shared `runAction`. Errors are stored as data (`ApiError` + action) and translated at render time in `task-errors.ts`, so visible errors switch language too; "try again" is only appended for transient errors. The UI updates local state from each API response rather than refetching.
- `next.config.ts` sets `poweredByHeader: false` and security headers (the CSP has no `script-src`, which the inline theme script relies on).

### i18n (es/en) and theme

- No i18n library and no locale in the URL. `lib/i18n/es.ts` is the source dictionary (`Dictionary = typeof es`); `en.ts` is typed against it, so a missing key is a TS error. Use `useTranslations()` from `I18nProvider` in Client Components and `format(template, values)` for `{placeholders}`. All user-visible text, including `aria-label`s, must come from the dictionaries.
- Locale resolution (`lib/i18n/config.ts`, `server.ts`): `locale` cookie → `Accept-Language` → `es`. `app/layout.tsx` reads cookies, which under `cacheComponents` forces `export const instant = false` (the whole layout is request-dependent; the build fails without it). Switching language updates provider state, the cookie and `<html lang>`, then `router.refresh()` only for metadata.
- Theme (`lib/theme.ts`, `ThemeProvider`): a sun/moon toggle button (`toggleTheme()`) sets light or dark via a `dark` class on `<html>` (Tailwind `@custom-variant dark` in `globals.css`). With no stored preference (internal value `"system"`) it follows `prefers-color-scheme` live. Stored in localStorage (source of truth) and mirrored to a `theme` cookie so SSR renders the right class; `THEME_INIT_SCRIPT` in `<head>` applies it before first paint. The button's icon and accessible name switch via `dark:` CSS classes, not React state, to avoid hydration mismatches.
- If the dark theme doesn't apply in `npm run dev` but `npm run build` CSS is correct, Turbopack is serving a stale `globals.css`: stop the dev server, delete `.next/dev` and restart. jsdom tests don't load Tailwind, so they can't catch this.

## Subagents

`.claude/agents/` defines project experts (all reply in Spanish): `experto-nextjs-mongodb` (implements), `experto-testing` (writes/runs tests), `experto-documentacion` (README), and read-only reviewers `experto-solid`, `experto-ux-ui`, `experto-seguridad`.

## Grading criteria (README "Qué se valora")

In order of weight: the app works and meets the assignment; code quality and sensible project structure; a video demo; documentation of work and decisions. Nothing outside the assignment's explicit requirements is penalized, so avoid scope creep (no auth, rate limiting or pagination). The block between `<!-- BEGIN cc:que-se-valora -->` and `<!-- END cc:que-se-valora -->` in the README is managed content — don't edit it by hand.
