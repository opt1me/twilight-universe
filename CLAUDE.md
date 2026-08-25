# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A UK Companies House front-end: company/officer search, a Risk Dashboard, filing history with bulk PDF→ZIP download, and charges analysis. Express 5 API proxy at the root (`server.js`, CommonJS) + React 19 / Vite client in `client/` (ESM, plain JSX — **no TypeScript**). Two separate npm projects with two separate lockfiles; not a workspace monorepo.

## Commands

| Task             | Command          | Where                                                                         |
| ---------------- | ---------------- | ----------------------------------------------------------------------------- |
| Dev (hot reload) | `npm run dev`    | `client/` — proxies `/api` to :3000, so **run `npm start` at the root too**   |
| Production build | `npm run build`  | root — runs `npm install` inside `client/` itself                             |
| Serve            | `npm start`      | root — serves `client/dist` on :3000                                          |
| Lint             | `npm run lint`   | `client/` **only** — there is no lint at the root, so `server.js` is unlinted |
| Test             | `npm test`       | `client/` (Vitest)                                                            |
| Format           | `npm run format` | root — Prettier over the whole repo                                           |

There is no CI. `/verify` runs build + lint + test in the right order; use it before deploying.

## Setup

`COMPANIES_HOUSE_API_KEY` is **required** and there is no `.env.example`. Create `.env` at the repo root:

```
COMPANIES_HOUSE_API_KEY=your_key_here
```

Nothing validates that the key exists — without it the server starts fine and every proxied call returns upstream 401. The key is sent as HTTP Basic **username with an empty password**; that is the Companies House convention, not a bug.

## Gotchas

- **`client/dist` is gitignored but is what the server serves.** `npm start` without a prior `npm run build` errors on every route.
- **The catch-all route is a regex (`app.get(/.*/, ...)`), not `'*'`.** Express 5's path-to-regexp rejects the bare string wildcard. Don't "simplify" it back.
- **404 is a success case** for `/insolvency` (returns `{ cases: [] }`) and `/charges` (returns `{ items: [] }`) — Companies House reports "none on record" as a 404. Don't convert these to error paths.
- **Two upstream hosts.** `api.company-information.service.gov.uk` for data, `document-api.company-information.service.gov.uk` for PDFs (separate axios instance, streamed with `.pipe(res)`).
- **Rate limiting is self-imposed.** Companies House allows 600 req/5 min. Pagination loops sleep manually (`setTimeout` 200 ms in `FilingHistory`, 100 ms in `ChargesList` and `OfficerProfile`). Keep the delays when adding fan-out. `items_per_page` is capped at 100 server-side because that's the API max.
- **Search and profile payloads have different shapes.** Search gives `title` + `address_snippet`; profile gives `company_name` + `registered_office_address` object. Handle both (`company.company_name || company.title`).
- **Officer ID extraction differs by source.** `officer.links?.self?.split('/')[2]` in `DirectorCard`/`App`, vs `officer.links.officer.appointments.split('/')` in `RiskDashboard`.
- **Charge status filtering must use `c.status?.includes('satisfied')`** — the API returns `fully-satisfied` as well as `satisfied`.
- **The `JustForYou` password gate in `App.jsx` is cosmetic and intentionally so.** It ships in the public bundle and the `/api/*` routes have no auth. This is a known, accepted trade-off for a personal tool — don't flag it as a bug or "fix" it unprompted.

## Architecture

- **No router, no state library.** All state is `useState` inside components (`App.jsx` alone holds ~13 hooks). "Navigation" is modal overlays plus `currentView`/`activeTab` strings.
- **Routing is faked** via `window.history.pushState` on `?company=`. There's no `popstate` listener, so Back doesn't close the dashboard.
- **The filings cache lives in `RiskDashboard`** as `allFilings` and is passed down to `FilingHistory`, `ChargesList`, and `OfficerProfile` as `cachedFilings`, with children filling it via `onFilingsFetched`. Each child also has its own fallback pagination loop. **If you add a consumer, thread both props** or you'll trigger a redundant full re-fetch of every filing.
- `FilingHistory` deliberately fetches all filings with `category: ''` and filters client-side, ignoring the server's `category` param — see the comment block in that file before changing it.
- **Filing display text lives in `client/src/lib/formatFiling.js`** and is shared by `FilingHistory` (`formatFiling`, returns `{title, subtitle, tags}`) and `OfficerProfile` (`formatFilingLine`, the single-line variant). It used to be duplicated in both components and drifted; keep it in the one module. Inside it, `raw` is the original API description and `title` is the display label -- **sub-type checks must test `raw`**, since `title` is reassigned before they run. `formatFiling.test.js` pins this down.
- `ChargesList.findChargeDocument` links a charge to its PDF by **date matching**, not ID, and silently finds nothing when dates don't line up.
- The server has **no caching layer** despite what the README claims; caching is only the in-memory `allFilings` object, lost on modal close.

Lint and tests are both clean (0 errors, 0 warnings). Keep them that way -- if an `exhaustive-deps` warning appears, check whether adding the dep causes a refetch loop before "fixing" it; the four existing suppressions are deliberate and each carries a comment explaining why.

## Style

- Prettier owns formatting — run `npm run format`, don't hand-align. The format-on-edit hook handles edited files automatically.
- **All styling is inline `style={{}}` objects** plus global utility classes in `client/src/index.css` (`glass-panel`, `btn`/`btn-primary`, `badge-*`, `toggle-group`, `input-field`, `animate-fade-in`, …). Design tokens are CSS variables on `:root`. Dark glassmorphism only, no light theme. **Don't introduce Tailwind, CSS modules, or styled-components** — reuse the existing classes.
- Components are arrow-function consts with `export default` at the bottom. `ErrorBoundary` is the one class component (needs `componentDidCatch`).
- ESLint overrides `no-unused-vars` with `varsIgnorePattern: '^[A-Z_]'`, so unused capitalized imports are allowed.

## Deployment

Render.com web service — Build Command `npm install && npm run build`, Start Command `npm start`, env var `COMPANIES_HOUSE_API_KEY`. Config is manual in the Render dashboard; there's no `render.yaml`. See @DEPLOYMENT.md for why Vercel needs a refactor first and for the free-tier cold-start caveat.

## Git

Work commits straight to `main` (no feature branches, no PRs so far). Commit messages use `Category: Summary` in Title Case — `UI:`, `Fix:`, `Feature:`, `Security:`, `Mobile:`.
