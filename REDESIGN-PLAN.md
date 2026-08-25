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

## Unverified assumption, flagged

The charge → PDF fix assumes `description_values.charge_number` exists on `category: 'mortgage'`
filings and matches `charges[].charge_code`. Not verifiable without live API data. P5 checks this
against a real company first; if it does not hold, keep date matching **plus** charge-code as a
second signal and note it here.

---

## Phases

Each phase ends with `npm run format`, client lint, `npm test`, `npm run build`, then one commit.
**Stopping rule: if a phase fails verification twice, stop at the last green commit and write the
outcome into the status table below. Do not push through a failure.**

| #   | Phase                                                                                      | Status      |
| --- | ------------------------------------------------------------------------------------------ | ----------- |
| P0  | Branch, deps, fonts, token block, delete glass + `!important` layer                        | not started |
| P1  | Server: PSC 404-as-success, search pagination passthrough                                  | not started |
| P2  | Pure modules + unit tests (`riskScore`, `officerId`, `screeningResolve`, lateness helpers) | not started |
| P3  | Router + `AppShell` + login gate; Back and deep-load verified                              | not started |
| P4  | `CompanyPage` header + `RiskBand` + tab rail + filings-cache provider                      | not started |
| P5  | Overview → Filings → Charges → Officers tabs                                               | not started |
| P6  | Officer profile                                                                            | not started |
| P7  | Search page + `ResultRow`; retire `CompanyCard` / `DirectorCard`                           | not started |
| P8  | Ownership tab (PSC)                                                                        | not started |
| P9  | Screening: build list, then results                                                        | not started |
| P10 | Network tab                                                                                | not started |
| P11 | Responsive pass at 390px + full `/verify`                                                  | not started |

P0–P5 is a realistic night. P6 onward is upside.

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
