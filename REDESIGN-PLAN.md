# Compendium redesign — build plan and progress log

Branch: `redesign/compendium`. Never pushed, never merged. `main` stays deployable.

**This file is the handoff.** Phase statuses below are updated as work lands, so read the
status table first to see where things stopped.

---

## Decisions taken before the run

| Question                        | Decision                                                                                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worked example scores 32 or 28? | **28.** The RISK-MODEL factor tables are normative; the mockups' 32 is illustrative fake data. `riskScore.test.js` asserts 28.                       |
| Where does the work land?       | Branch `redesign/compendium`, committed per phase, **not pushed**.                                                                                   |
| If the night runs out?          | **Depth over breadth.** Stop at the last phase that completes properly. Unbuilt screens do not exist on the branch rather than existing half-styled. |

## Corrections applied to the spec

The handoff was written against a tree older than `96cb472`. These deviations are deliberate:

1. **`lib/formatFiling.js` is not created — it already exists.** The component plan lists it as new
   and the Filings section asks for the `formatFiling` / `formatDescription` consolidation. Done in
   `96cb472`. Extended in place, not rewritten. Its 27 existing tests must keep passing.
2. **Server changes are required**, contrary to API-AUDIT's headline. Two, both to existing routes:
   PSC needs 404-as-success, and both search routes need `items_per_page` / `start_index`
   passthrough. See P1.
3. **`part-satisfied` gets an explicit third case.** The spec's `!status.includes('satisfied')`
   rule buckets a partly-outstanding charge as satisfied. API-AUDIT contradicts this itself.
4. **The charge-status gotcha is already regressed** in `RiskDashboard.jsx` and `exportToCSV`
   (`status === 'outstanding'`). Fixed on the way past, not preserved.
5. `index.css` has a second breakpoint (`480px`) and several classes the delete list misses
   (`.custom-checkbox`, `.input-group`, `.animate-fade-in`, `fadeIn`, `::-webkit-scrollbar`).

## Live API findings

The key arrived mid-run, so P1 onward is verified against the real API (company `00445790`,
9 charges, 8,367 filings). Four findings that change the spec:

**1. The charge → PDF fix in the spec is wrong on both sides, and there is a much better join.**
It says match `charges[].charge_code` against `description_values.charge_number` on mortgage
filings. In reality:

- Charges carry **`charge_number`** (an integer), not `charge_code`. No `charge_code` field exists.
- Mortgage filings have **no** `description_values.charge_number`. Older ones only carry free text
  like `"...  /full /charge no 7"` in `description_values.description`.
- **`charge.transactions[].links.filing` already contains the exact filing-history transaction
  ID.** Verified: both outstanding charges on `00445790` resolve to `MG01` filings with
  `links.document_metadata` present and real page counts (8pp, 6pp — exactly the design's
  `MR01 · 8pp` button).

So the document link is an **exact ID join**, not a heuristic. This supersedes both today's date
matching and the spec's proposed code matching. Implement the transactions link.

**2. Fetch charge documents with `category=mortgage`.** 20 filings instead of 8,367 for that
company — 1 request instead of 84. The Charges tab must not depend on the full filing cache.

**3. The PSC 404 shim is defensive only — my original justification was wrong.** The PSC endpoint
returns `200` with an empty envelope for companies with no PSC, and does so even for a nonexistent
company number. It does not 404 in the common case. The shim is kept for consistency with the
insolvency and charges routes, but Ownership was never going to break the way I claimed.

**4. `08472913` is not Northgate Millworks.** It is POLESDEN CONSULTING LIMITED, **dissolved**,
incorporated 2013-04-04. The entire worked example is synthetic, which is further reason the factor
tables win over the mockups' 32. `riskScore` tests therefore run against **fixtures** describing
the spec's company, not against live `08472913` — which would score 30 on status alone.

Charge statuses seen live: `outstanding`, `fully-satisfied`. `particulars` came back as an object
(`{type, description}`), confirming the string-or-object handling is still needed.

---

## Phases

Each phase ends with `npm run format`, client lint, `npm test`, `npm run build`, then one commit.
**Stopping rule: if a phase fails verification twice, stop at the last green commit and write the
outcome into the status table below. Do not push through a failure.**

| #   | Phase                                                                                      | Status                        |
| --- | ------------------------------------------------------------------------------------------ | ----------------------------- |
| P0  | Branch, deps, fonts, token block, delete glass + `!important` layer                        | **done** `dc691d5`            |
| P1  | Server: PSC 404-as-success, search pagination passthrough                                  | **done** `7cfd67b`            |
| P2  | Pure modules + unit tests (`riskScore`, `officerId`, `screeningResolve`, lateness helpers) | **done** `31d7611`            |
| P3  | Router + `AppShell` + login gate; Back and deep-load verified                              | **done** `0d6d589`            |
| P4  | `CompanyPage` header + `RiskBand` + tab rail + filings-cache provider                      | **done** `aacde49`            |
| P5  | Overview → Filings → Charges → Officers tabs                                               | **done** `ee49493`, `4290e53` |
| P6  | Officer profile                                                                            | **done** `c184ddb`            |
| P7  | Search page + `ResultRow`; retire `CompanyCard` / `DirectorCard`                           | **done** `58a0c21`            |
| P8  | Ownership tab (PSC)                                                                        | **done** `249496a`            |
| P9  | Screening: build list, then results                                                        | **done**                      |
| P10 | Network tab                                                                                | **done** `this commit`        |
| P11 | Responsive pass at 390px + full `/verify`                                                  | **done** for everything built |

### Where this landed

**All eleven screens are built**, verified against the live Companies House API and responsive at
390px. Full verify green: Prettier, ESLint (0 errors, 0 warnings), `node --check`, 319 tests across
13 files, production build.

Exports were added beyond the handoff's scope, at the owner's request:

- **XLSX** — the data. Five sheets for a company (Summary, Risk factors, Officers, Charges,
  Ownership), one wide sheet for a screening run. Styled headers, frozen panes, autofilter, sized
  columns, risk bands colour-filled.
- **PDF** — the formatted report. Title block with the score in its band colour, the five-factor
  breakdown, particulars, charges, officers, ownership, and a standing "not a credit rating"
  footer. Landscape for screening runs.

Both read one model (`lib/exportModel.js`), so a field added to a screen reaches both formats and
both scopes. `exceljs` and `jspdf` are dynamically imported at click time and land in their own
chunks rather than the main bundle.

### Known gaps, deliberately left

- **`formatFiling` renders raw ISO dates inside filing subtitles** ("made up to 2018-10-31").
  Cosmetic; its 27 pinned tests encode that format, so changing it is a deliberate edit rather than
  a drive-by.
- **Punctuality is scored from the overdue flags alone on the search, screening and network
  screens.** Scoring it properly needs the filing history, which is up to 84 requests for one
  company. The company page uses the full history once the Filings tab has been opened.
- **No server-side caching.** The README claims it and it still does not exist; the client cache is
  per session. A 60-second in-memory cache on the proxy would cut screening and network fan-out
  substantially.
- **PSC statements** (`/company/{n}/persons-with-significant-control-statements`) are not fetched.
  Companies that file a statement instead of naming a PSC show the empty state.
- **Disqualified officers** are not surfaced. API-AUDIT flags it as the strongest single signal in
  the register, but linking it is name-based rather than an ID join and needs an explicit
  "possible match, verify manually" treatment rather than being folded into the score.

### P0 — Foundation

- `npm i react-router-dom` in `client/`.
- Google Fonts link into `client/index.html`: Space Grotesk 400/500/600/700, JetBrains Mono
  400/500/700.
- Replace the `:root` token block in `index.css` with the full Compendium palette. Drop `Inter`
  from the `body` stack (never loaded) for Space Grotesk.
- Delete: `.glass-panel`, `.toggle-group`, `.toggle-btn`, `.badge-*`, `.custom-checkbox`,
  `.input-group`, `.animate-fade-in`, `fadeIn`, the `::-webkit-scrollbar` block, both `@media`
  blocks in full — including every `div[style*='…']` attribute hack.
- Keep `spin`; add `pulse`.

**This breaks the current app.** Expected: the old components reference deleted classes and are
replaced over P3–P10. The branch does not render meaningfully until P4.

### P1 — Server

- `/api/company/:n/psc`: 404 → `{ items: [], active_count: 0, ceased_count: 0, total_results: 0 }`.
- `/api/search` and `/api/search/officers`: accept `items_per_page` (cap 100, default 20) and
  `start_index`, matching the filing-history route's existing shape.
- Preserve: the regex catch-all, the 100 cap, Basic-auth-with-empty-password, existing
  404-as-success on insolvency and charges.

### P2 — Pure modules

Highest-confidence unattended work: no API, fully testable.

- `lib/riskScore.js` — all five factors per RISK-MODEL, including the 21-month first-accounts
  exception and the 6-month public-company rule. Returns `{ total, band, factors[] }` with factors
  in the spec's display order (Insolvency, Status, Secured lending, Punctuality, Turnover).
- `lib/officerId.js` — normalises `links.self` and `links.officer.appointments`.
- `lib/screeningResolve.js` — the five matching rules, name normalisation, duplicate detection.
- Lateness delta helpers into the existing `lib/formatFiling.js`.
- Tests for each, with fixtures. The example company must total **28**.

### P3 — Shell and routing

Routes per the spec table. `/?company=NNN` redirects to `/company/NNN/overview`.

**Verify before building any screen content:** Back closes a company page to search; Back moves
between tabs; a company URL deep-loads; Back from an officer profile returns to the company page.

### P4 — Company spine

Header, `RiskBand` (gauge + factor cells), tab rail. The filings cache becomes a provider keyed by
company number so it survives tab changes and is threaded once — the current per-child
`cachedFilings` / `onFilingsFetched` pattern does not scale to the new consumers.

### P5–P11

Per the spec's build order. Charges carries the doc-matching change and the `part-satisfied` fix.
Filings ports `FilingHistory` largely as-is, keeping `category: ''` + client-side filtering.
`ResultRow` must inherit `CompanyCard.test.jsx`'s search-vs-profile shape assertions.

---

## Progress log

Appended as phases land.
