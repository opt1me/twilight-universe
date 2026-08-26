# Handoff: Compendium — Twilight Universe redesign

## Overview

A full redesign of the Twilight Universe Companies House front-end, renamed **Compendium**. It replaces the dark-glassmorphism, modal-stack UI with a routed, responsive application built for deep due diligence: reading filings, charges, ownership and officer networks on a company.

Four problems drove it:

1. **Navigation was modals all the way down.** Everything lived in `position: fixed` overlays with `currentView` / `activeTab` strings, `pushState` faked the URL, and there was no `popstate` listener — so Back never closed the dashboard. This redesign is real routes.
2. **Mobile was a desktop layout beaten into shape** with `!important` overrides in `index.css` targeting inline styles by attribute selector (`div[style*='fixed']`, `div[style*='grid-template-columns']`). All of that comes out.
3. **The risk signal was buried.** A `HIGH/MEDIUM/LOW` string from three hardcoded checks, sitting inside a 900px-wide modal. It is now a scored band with its five contributing factors broken out, pinned under the company header on every tab.
4. **Bulk search and export felt bolted on.** A bare tag input that guessed at matches. It is now a resolution flow: paste anything, see what resolved to what, fix the ambiguous ones, then run.

The redesign is **feature-complete against the current app** — nothing was dropped — plus one new tab (Ownership) built on the PSC endpoint that `server.js` already proxies but the client never called, and one new tab (Network) built on officer appointments.

## About the design files

The files in this bundle are **design references created as HTML**. They are prototypes showing intended layout, styling and behaviour. They are **not production code to copy**.

The target is the existing codebase: **React 19 + Vite**, plain JSX (no TypeScript), in `client/`, with an Express 5 API proxy at the repo root (`server.js`, CommonJS). Recreate these designs there, following that project's established conventions:

- **All styling is inline `style={{}}` objects** plus global utility classes and CSS custom properties in `client/src/index.css`. Do not introduce Tailwind, CSS modules, or styled-components.
- Components are arrow-function `const`s with `export default` at the bottom.
- Prettier owns formatting. Run `npm run format`.
- `ErrorBoundary` is the one class component and stays that way.

Two design files are included:

- `Compendium.dc.html` — **the redesign**. Eleven screens.
- `Twilight Universe - Current.dc.html` — the **existing** app, recreated from source, for before/after comparison. Not a build target.

Both use a bottom-centre screen switcher and a `DESKTOP / MOBILE 390` viewport toggle. **Both are prototype harnesses, not features.** Do not build them.

## Fidelity

**High fidelity.** Final colours, typography, spacing, and interaction states. Every hex value, font size, radius and grid column definition below is the exact value used in the prototype. Recreate the UI to match.

---

# Design tokens

Add these to `:root` in `client/src/index.css`, replacing the existing token block. Delete `--glass-bg` and `--glass-border` — there is no glass in this design, and no `backdrop-filter` anywhere.

## Colour

```
/* surfaces, darkest to lightest */
--canvas:        #0b0d10   /* page background */
--bar:           #0e1114   /* top bar, icon rail, bottom tab bar */
--surface:       #12151a   /* panel body */
--panel-head:    #14171c   /* panel header row, inputs, ghost buttons */
--band:          #16191f   /* risk band gauge cell, nested panels */
--raised:        #1b1f26   /* avatars, doc-type chips, inactive rail item */
--track:         #22272f   /* score bar track */

/* borders, lightest use to strongest */
--hairline:      #1a1e24   /* table row separators */
--border:        #1e232a   /* panel borders */
--border-strong: #262b33   /* inputs, buttons, risk band outer */
--border-chip:   #2a3038   /* keyboard hint chips */
--border-focus:  #2f6b7d   /* focused input, dashed paste target */

/* text, brightest to dimmest */
--text:          #e8eaed
--text-2:        #dfe3e8   /* table values */
--text-3:        #b6bcc6   /* ghost button labels */
--muted:         #8b929e   /* secondary copy, panel labels */
--dim:           #6c7382   /* mono micro-labels, inactive icons */
--faint:         #565d6a   /* counts, unit suffixes */
--faintest:      #4a5260   /* row chevrons */

/* accent */
--accent:        #4bb8d4
--accent-hover:  #7fd0e5
--accent-ink:    #08222b   /* text on accent fill */

/* semantic */
--good:          #57b98a
--warn:          #d19a4b
--bad:           #d4614b
--neutral:       #8b929e
```

**Semantic tints**, used as chip and row backgrounds. Always the flat colour at 12% alpha:

```
--good-tint:     rgba(87, 185, 138, 0.12)
--warn-tint:     rgba(209, 154, 75, 0.12)
--bad-tint:      rgba(212, 97, 75, 0.12)
--neutral-tint:  rgba(139, 146, 158, 0.12)
--accent-tint:   rgba(75, 184, 212, 0.12)
```

Two more, used only for selected/emphasised rows:

- Selected filing row background: `rgba(75, 184, 212, 0.06)`
- Ambiguous screening row: `rgba(209, 154, 75, 0.04)`; unresolved row: `rgba(212, 97, 75, 0.04)`

**Status → colour mapping**, used consistently in every table, chip and node:

| Company status    | Colour      |
| ----------------- | ----------- |
| Active            | `--good`    |
| Liquidation       | `--bad`     |
| Dissolved, closed | `--neutral` |
| Anything else     | `--warn`    |

## Typography

Two families, loaded from Google Fonts:

```html
<link
  href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap"
  rel="stylesheet"
/>
```

- **Space Grotesk** — all prose, headings, labels, button text.
- **JetBrains Mono** — every number, date, company registration number, charge code, SIC code, document type, and all micro-labels. This is the load-bearing typographic decision in the design: if it is data, it is mono.

Scale as used:

| Role                                 | Size                               | Weight | Family   | Notes                                                                   |
| ------------------------------------ | ---------------------------------- | ------ | -------- | ----------------------------------------------------------------------- |
| Page h1 (company / officer name)     | 30px desktop, 24px mobile          | 600    | Grotesk  | `letter-spacing: -0.02em`, `line-height: 1.15`                          |
| Section h1 (Search, Screening)       | 22px                               | 600    | Grotesk  | `letter-spacing: -0.015em`                                              |
| Card title (charge holder, PSC name) | 15px                               | 600    | Grotesk  |                                                                         |
| Row title                            | 14px                               | 500    | Grotesk  | 13.5px in denser tables                                                 |
| Body / table value                   | 13px                               | 400    | Grotesk  |                                                                         |
| Secondary line                       | 12.5px                             | 400    | Grotesk  | colour `--muted`                                                        |
| Meta / caption                       | 12px, 11.5px                       | 400    | Grotesk  |                                                                         |
| **Panel label**                      | 9.5px                              | 400    | **Mono** | `letter-spacing: 0.14em`, `text-transform: uppercase`, colour `--muted` |
| **Chip / badge**                     | 9.5px                              | 400    | **Mono** | `letter-spacing: 0.1em`, uppercase                                      |
| **Field micro-label**                | 9px                                | 400    | **Mono** | `letter-spacing: 0.12em`, uppercase, colour `--faint`                   |
| Score, large numeral                 | 24px (band), 20–22px (factor/stat) | 700    | Mono     |                                                                         |
| Score, table                         | 13px                               | 700    | Mono     |                                                                         |
| Date / number in a row               | 12.5px                             | 400    | Mono     |                                                                         |

Body copy that wraps gets `text-wrap: pretty`.

## Radius

| Value | Used for                                                                    |
| ----- | --------------------------------------------------------------------------- |
| 4px   | chips, badges, checkboxes                                                   |
| 5px   | segmented-control items, small chips                                        |
| 6px   | buttons, inputs, tabs (top corners only: `6px 6px 0 0`)                     |
| 7px   | segmented-control containers, rail items, legend, avatars on corporate PSCs |
| 8px   | panels, risk band                                                           |
| 10px  | login card                                                                  |
| 50%   | officer/person avatars, graph nodes, status dots                            |

## Spacing and sizing

- **Page gutter:** `22px` desktop, `16px` mobile. Applied as padding on every screen container.
- **Top bar height:** `54px`. **Icon rail width:** `60px`.
- **Button heights:** `30px` (in-panel), `32px` (header actions), `34px` (primary CTA).
- **Input heights:** `32px` (top bar search), `36px` (in-panel filter), `42px` (login), `46px` (main search).
- **Avatar sizes:** `24px`, `28px` (table rows), `34px` (cards), `52px` (officer profile header).
- **Panel header padding:** `12px 16px`. **Panel body row padding:** `13px 16px` or `14px 16px`.
- **Table row separator:** `1px solid var(--hairline)`.
- **Score bar:** `4px` tall, `2px` radius, `40px` wide in tables. Factor bars are `3px` tall. PSC control bars are `5px` tall, `74px` wide.

No shadows anywhere except the login CTA focus ring (`0 0 0 3px rgba(75, 184, 212, 0.1)`) and the prototype harness. Depth comes from surface value plus a 1px border.

## Keyframes

Two, both already needed:

```css
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}
```

`spin` on loading spinners at `0.9s linear infinite`. `pulse` on text cursors and skeleton rows at `1.1s` / `1.5s ease-in-out infinite`.

---

# Routing

The current app has **no router**. Add one — `react-router-dom` v6 or v7 — and delete the `pushState` URL faking in `App.jsx` (the two `useEffect` blocks handling `?company=`) along with the `currentView` / `activeTab` string state in `RiskDashboard.jsx`.

| Route                        | Screen                                 |
| ---------------------------- | -------------------------------------- |
| `/`                          | Search                                 |
| `/company/:number`           | redirect → `/company/:number/overview` |
| `/company/:number/overview`  | Company · Overview                     |
| `/company/:number/filings`   | Company · Filings                      |
| `/company/:number/charges`   | Company · Charges                      |
| `/company/:number/officers`  | Company · Officers                     |
| `/company/:number/ownership` | Company · Ownership                    |
| `/company/:number/network`   | Company · Network                      |
| `/officer/:officerId`        | Officer profile                        |
| `/screening/new`             | Screening · build list                 |
| `/screening/:runId`          | Screening · results                    |

**Requirements this fixes, and must be verified:** browser Back closes a company page and returns to search; Back moves between company tabs; a company URL is shareable and deep-loads; Back from an officer profile returns to the company page it was opened from.

The `?company=` deep-link currently supported must keep working — redirect `/?company=08472913` to `/company/08472913/overview`.

**Keep the catch-all as a regex.** `server.js` uses `app.get(/.*/, ...)` because Express 5's path-to-regexp rejects the bare `'*'` string. Do not "simplify" it. With client-side routing every one of the routes above will be served through it.

The `JustForYou` password gate wraps the router. It is cosmetic, ships in the public bundle, and that is a known accepted trade-off for a personal tool — do not "fix" it, and do not add auth to `/api/*` unprompted.

---

# App shell

Persistent across every screen except the login gate.

## Desktop (≥768px)

**Icon rail**, `60px` wide, full height, `--bar` background, `1px solid var(--border)` right border. `14px` vertical padding, `6px` gap between items.

- Wordmark mark at top: `30×30px`, `7px` radius, `--accent` fill, `--accent-ink` letter `C`, Mono 15px/700. `12px` bottom margin.
- Three nav items, `36×36px`, `8px` radius, `17px` icons. Active: `--raised` background, `--accent` stroke. Inactive: transparent, `--dim` stroke.
  - Search (`search`) → `/`
  - Bulk (`list`) → `/screening/new`
  - Company (`file-text`) → current company, active on any `/company/*` or `/officer/*` route
- Lock icon (`lock`, `16px`, `--dim`) pinned to the bottom with `margin-top: auto`.

**Top bar**, `54px` high, `--bar` background, `1px solid var(--border)` bottom border, `0 22px` padding, `14px` gap.

- Breadcrumb, left. Mono 11px, `letter-spacing: 0.05em`, `--dim`, with a `11px` `chevron-right` separator and the final segment in `--text`. Truncates with `text-overflow: ellipsis`. Hidden on the search screen. Segments by route:
  - `/company/*` → `SEARCH › 08472913`
  - `/officer/*` → `NORTHGATE MILLWORKS › E. J. HARGREAVES`
  - `/screening/new` → `BULK › NEW LIST`
  - `/screening/:id` → `BULK › 20 COMPANIES`
  - The first segment is a link back.
- Search field, right, `margin-left: auto`, `max-width: 400px`, `32px` high, `--panel-head` background, `--border-strong` border, `6px` radius. `search` icon `14px` `--dim`, placeholder "Search" 13px `--dim`, and a `⌘K` hint chip right-aligned (Mono 10px, `--faint`, `1px solid var(--border-chip)`, `4px` radius, `1px 5px` padding). Opens the search screen; wire `⌘K` / `/` to focus it.

## Mobile (<768px)

- **No icon rail.** The wordmark mark shrinks to `26×26px` / `6px` radius and moves into the top bar, far left.
- The `⌘K` hint is hidden.
- The rail becomes a **bottom tab bar**: three equal-flex items, `--bar` background, `11px 0 13px` padding, `19px` icons above a Mono 9px `letter-spacing: 0.1em` uppercase label in the icon's own colour.
- Every metadata row that used `·` dot separators switches to a stacked column with `3px` gap — see "Responsive rules".

---

# Screens

Eleven. Every layout value below is exact.

## 1. Login gate

Full-viewport centred, `--canvas` background, `24px` padding. Content `max-width: 380px`.

- Wordmark above the card: `34×34px` accent mark + "Compendium" 20px/600, `11px` gap, `30px` bottom margin.
- Card: `--surface`, `1px solid var(--border)`, `10px` radius.
  - Body `22px 24px 24px`. Heading "Restricted access" 17px/600. Sub-copy 13.5px `--muted`, `line-height: 1.55`, `22px` bottom margin: _"This instance is private. Enter the access code to continue."_
  - Field label: Mono 9.5px uppercase `--dim`, "Access code".
  - Input `42px`, `--panel-head`, `--border-focus` border, `6px` radius, focus ring `0 0 0 3px rgba(75,184,212,0.1)`. `lock` icon `15px` `--dim`. Masked value renders Mono 15px with `letter-spacing: 0.28em`.
  - CTA: full width, `42px`, `--accent` fill, `--accent-ink` text, 14px/600, `arrow-right` icon `14px`.
  - Footer strip: `13px 24px`, `#0f1216` background, `1px solid var(--border)` top border, 12px `--dim`: _"The gate is convenience only — it does not protect the API proxy behind it."_
- Error state: input border `--bad`, message below in `--bad` 12.5px.

## 2. Search

`22px` gutter, `22px` vertical gap between blocks.

**Heading.** "Search Companies House" 22px/600; sub "Companies and officers, by name or registration number." 13.5px `--muted`.

**Type toggle.** Segmented control, `width: fit-content`, `4px` padding, `--surface` background, `1px solid var(--border)`, `8px` radius, `4px` gap. Items `7px 13px`, `5px` radius, 13px/500, `14px` leading icon. Active: `--border-strong` background, `--text`. Inactive: transparent, `--muted`. Options: **Companies** (`building-2`) / **Officers** (`user`).

**Search input.** `46px` high, `--panel-head`, `--border-focus` border, `8px` radius, focus ring `0 0 0 3px rgba(75,184,212,0.09)`, `14px` padding, `12px` gap. `search` icon `17px` in `--accent`. Value 15px `--text`. A `1px × 18px` `--accent` caret with the `pulse` animation.

While a request is in flight, a right-aligned Mono 10.5px `--dim` group shows a `13px` `loader-circle` spinning plus the word "searching" (**word hidden on mobile**). Below the field, Mono 10.5px `--faint`: `14 matches · ranked by name match`.

> This addresses "search feels slow / unclear what's happening" — the state is always visible and the result count is stated.

**Results.** A **table, not cards.** The existing `CompanyCard.jsx` / `DirectorCard.jsx` 340px card grid is retired — cards cost too much vertical space for a due-diligence read.

Panel: `--surface`, `1px solid var(--border)`, `8px` radius. Header row `12px 16px`, `--panel-head`, Mono 9.5px label "RESULTS" and a right-aligned accent action "Add all to a screening list" (`plus` icon, 12px).

Row: `14px 16px`, `1px solid var(--hairline)` bottom border.

```
desktop  grid-template-columns: 1fr 96px 92px 14px
mobile   grid-template-columns: 1fr 14px
gap: 14px; align-items: center
```

- Col 1: company name 14px/500, then a status chip inline; second line Mono 12px number `·` dot `·` address, truncating.
- Col 2 _(desktop)_: incorporation date, Mono 12.5px `--muted`.
- Col 3 _(desktop)_: risk score — `40×4px` track with a coloured fill, then the score Mono 13px/700 in the same colour.
- Col 4: `chevron-right` 14px `--faintest`.
- Footer: "Showing 5 of 14", Mono 11px `--faint`.

Score columns are **hidden on mobile** — the fan-out cost is not worth it on a phone.

**Recent.** Mono 9.5px label, then wrapping chips: `28px` high, `11px` padding, `--surface`, `1px solid var(--border)`, `6px` radius, 12.5px `--text-3`, prefixed with a Mono 10px `--faint` type tag (`CO` / `OF`). Backed by `localStorage`.

## 3–8. Company page

A shared header + tab rail, then per-tab content. All six tabs share the header; it does not remount between tabs.

### Shared header

**Identity block.** Status chip (`22px` high, `9px` padding, `5px` radius, `--good-tint` background, `1px solid rgba(87,185,138,0.28)`, Mono 10px uppercase `--good`), then Mono 12px `--muted` company number, then a `12px` `copy` icon. Below: h1 30px/600 `letter-spacing: -0.02em`. Below that, a metadata row 13px `--muted` with `3px` round dot separators: company type · `Incorporated` + Mono date in `#c3c8d0` · locality.

**Actions**, top-right, `8px` gap, `32px` high, `6px` radius:

- **Export** — `--accent` fill, `--accent-ink`, 13px/600, `download` icon. Produces the CSV the current app produces.
- **Companies House** — `--panel-head` fill, `--border-strong` border, `--text-3`, `external-link` icon. Links to `find-and-update.company-information.service.gov.uk/company/{n}`. Label text hidden on mobile, icon only.

**Risk band.** `20px` top margin, `1px solid var(--border-strong)`, `8px` radius, `--panel-head` background, `overflow: hidden`.

```
desktop  grid-template-columns: 230px 1fr    (vertical divider between cells)
mobile   grid-template-columns: 1fr          (horizontal divider)
```

_Gauge cell_ — `17px 19px` padding, `--band` background, `16px` gap.

- Ring: `74×74px` SVG, `viewBox="0 0 100 100"`, `transform: rotate(-90deg)`. Track `<circle r="42" stroke="#22272f" stroke-width="10">`. Fill same geometry, `stroke-linecap="round"`, colour by band, `stroke-dasharray="{score/100 × 263.9} 263.9"` (circumference of r=42 is 263.9).
- Centred over it: score, Mono 24px/700.
- Beside: Mono 9.5px uppercase `--dim` "RISK SCORE"; band label 19px/600 in the band colour; Mono 11px `--dim` `32 / 100`.

_Factor cells_ — desktop `grid-template-columns: repeat(5, 1fr)`, each `14px 15px` with a `1px solid var(--border)` right border. Per cell: Mono 9.5px uppercase `--dim` label; the points as Mono 20px/700 in the factor colour with a Mono 11px `--faint` `/max` suffix; a `3px` bar; then a 11.5px `--muted` detail sentence.

**On mobile the five cells become rows** inside `6px 16px 12px` padding: label (Mono 9.5px, flex 1) · `52×3px` bar · `points/max` right-aligned in a `42px` column, with the detail sentence on a second line at 12px.

**Provenance line** below the band, `9px` top margin, 11.5px `--faint`, with a `12px` `circle-alert` icon:

> Heuristic, not a credit rating. Status, insolvency and charges are read from the register; punctuality is derived by comparing filing dates against statutory deadlines, with the 21-month rule applied to first accounts.

Full scoring spec, including the first-accounts exception, is in **`RISK-MODEL.md`**. Implement it as a pure module — `client/src/lib/riskScore.js` — so search rows, the company band, the screening table and the network nodes all use one function.

**Tab rail.** `20px` top margin, `1px solid var(--border)` bottom border, `3px` gap, `overflow-x: auto` with `scrollbar-width: none` (**required** — without it the scrollbar overlays the labels at mobile width).

Tabs: `9px 14px`, `6px 6px 0 0` radius, `margin-bottom: -1px`, 13.5px. Active: `--panel-head` background, `1px solid var(--border-strong)` with `border-bottom-color` matching the background so it merges into the rule, weight 600, `--text`. Inactive: transparent, weight 400, `--muted`. Each carries a Mono 11px `--faint` count.

Order and counts: `Overview` · `Filings 1,280` · `Charges 3` · `Officers 5` · `Ownership 3` · `Network 6`.

### 3. Overview

`22px` gutter, `18px` gap. `grid-template-columns: 1fr 1fr` desktop, `1fr` mobile.

- **Registered particulars** panel. Label/value rows, `10px 0`, `1px solid var(--hairline)`, 13px, label `--muted` left, value `--text-2` right-aligned. Values that are dates, codes or numbers use Mono. Six rows: Registered office, SIC codes, Last accounts made up to, Accounts next due, Confirmation statement due, Accounts category.
- **Charges · 2 outstanding** panel. Header carries a "View all" accent link to the Charges tab. Rows `11px 0`: holder name 13.5px/500 + status chip right; second line Mono created date · dot · classification, 12px `--muted`.
- **Officers · 3 active, 2 resigned** panel, `grid-column: span 2` desktop. Shows active officers only, "View all" to the Officers tab. Rows:

```
desktop  grid-template-columns: 1.4fr 1fr 1fr 90px 14px
mobile   grid-template-columns: 1fr 14px
```

`28px` `7px`-radius `--raised` avatar with Mono 11px/700 initials; name 13.5px/500 with role + appointed date beneath; then occupation, other-appointment count, status chip, chevron. Middle columns hidden on mobile.

### 4. Filings

`14px` gap.

**Filter row.** A `36px` filter input (`filter` icon, placeholder "Filter 1,280 filings") flexing beside a category segmented control with `overflow-x: auto`, `scrollbar-width: none`, `max-width: 100%`. Categories with counts: `All 1,280` · `Accounts 24` · `Confirmation 13` · `Officers 41` · `Charges 9`.

> Keep the existing behaviour from `FilingHistory.jsx`: fetch everything with `category: ''` and filter client-side, ignoring the server's `category` param. The comment block in that file explains why — the shared `allFilings` cache depends on it.

**Selection bar** (visible when anything is selected). `10px 14px`, `1px solid var(--border-focus)`, `7px` radius, `rgba(75,184,212,0.07)` background.

- Left: a `16px` checked box (`--accent` fill, `--accent-ink` tick at `stroke-width: 3.4`), then `3 selected · 23 pages` (count Mono 700, suffix `--muted`), then an accent link "Select all 892 with documents".
- Right: "Clear" in `--muted`, then a `30px` `--accent` **Download ZIP** button.

The page total comes from the filing-history `total_count`; the "with documents" count from filings that have `links.document_metadata`. ZIP behaviour is unchanged from the current `handleBulkDownload` — JSZip + file-saver.

**Rows.**

```
desktop  grid-template-columns: 16px 1fr 120px 150px
mobile   grid-template-columns: 16px 1fr
gap: 14px; align-items: start; padding: 14px 16px
```

- Checkbox `16px`, `4px` radius. Unchecked: `--raised` fill, `--border-chip` border, transparent tick. Checked: `--accent` fill and border, `--accent-ink` tick.
- Selected row background `rgba(75,184,212,0.06)`.
- Title 14px/500, then a Mono 9.5px `--raised`/`--muted` **document-type chip** (`AA`, `CS01`, `MR01`, `TM01`, `SH01`, `IN01`), then an optional **derived-lateness chip** in `--warn-tint`/`--warn`: `+5d vs deadline`, `+3y 6m vs event date`. Phrase these as deltas, never "filed late" — they are computed, not reported.
- Subtitle 12.5px `--muted`, `line-height: 1.45`. Keep the existing `formatFiling` logic that turns kebab-case API descriptions into readable titles. **`formatFiling` in `FilingHistory.jsx` and `formatDescription` in `OfficerProfile.jsx` are near-duplicates — consolidate them into one shared module during this rebuild.**
- Desktop col 3: Mono 12.5px date `--text-2` over 11.5px `--dim` category.
- Desktop col 4: right-aligned Mono 11px `--faint` page count, then a `28px` ghost **PDF** button in `--accent` with a `file-text` icon.
- **Mobile:** date, category and a `PDF · 11pp` accent link move onto a third line inside col 2 as a Mono 11px row.
- Filings with no `links.document_metadata` render a "No document" state instead of a button. Pre-2003 paper filings often have none.
- Footer: `8 of 1,280 · all pages cached` + a "Load more" accent link.

### 5. Charges

`14px` gap. Filter segmented control: `All 3` / `Outstanding 2` / `Satisfied 1`, with a right-aligned Mono 11px `--faint` note: "Documents matched by charge code, not date".

> **This is a behaviour change.** `ChargesList.findChargeDocument` currently matches a charge to its PDF **by date**, and silently finds nothing when dates do not line up. Match `charges[].charge_code` against `description_values.charge_number` on `category: 'mortgage'` filings instead.

**Status test:** `c.status?.includes('satisfied')` — the API returns both `satisfied` and `fully-satisfied`. Existing gotcha, do not regress it.

One panel per charge:

- Header `14px 16px`, `--panel-head`: holder name 15px/600 (from `persons_entitled[].name`, falling back to `classification.description`) + status chip; right, a ghost button `MR01 · 8pp` with a `download` icon.
- Body: `grid-template-columns: 300px 1fr` desktop, `1fr` mobile.
  - Left: four Mono label/value rows, `7px 0` — Charge code, Created, Delivered, and either Satisfied or "Outstanding since".
  - Right: Mono 9.5px "PARTICULARS" label, then the particulars text 13px `--text-3`, `line-height: 1.55`. `particulars` can be a string or an object — handle both, as the current component does.

### 6. Officers

Filter segmented control `All 5` / `Active 3` / `Resigned 2`, and a right-aligned accent link "See these officers as a network" (`network` icon) to the Network tab.

Card grid: `repeat(auto-fill, minmax(330px, 1fr))` desktop, `1fr` mobile, `12px` gap. Each card `--surface`, `1px solid var(--border)`, `8px` radius, `15px 16px`, `12px` internal gap, three stacked sections separated by `1px solid var(--hairline)`:

1. `34px` `7px`-radius avatar with Mono 12px/700 initials · name 14.5px/600 + role 12.5px `--muted` · status chip.
2. A `1fr 1fr` grid of four fields, each a Mono 9px uppercase `--faint` micro-label over its value: Appointed, Resigned, Occupation, Born. Dates and the birth year are Mono; occupation is not. **Born is year only** — the API gives month and year, never a full date.
3. Nationality + residence 12.5px `--muted`, and an accent `{n} other` link with a chevron to that officer's profile.

### 7. Ownership _(new)_

Built on `/api/company/:n/psc`, already proxied and previously unused.

Intro copy 13px `--muted`, `max-width: 620px`: _"Persons with significant control — who actually owns and controls the company, as notified to the register. Percentages are declared in bands, not exact figures."_ Filter control `All 3` / `Active 2` / `Ceased 1` from the list envelope's `active_count` / `ceased_count`.

One panel per PSC.

**Header** `14px 16px`, `--panel-head`, `align-items: center` desktop / `flex-start` mobile, `flex-wrap: wrap`:

- Avatar `34px`, Mono 12px/700 initials. **`50%` radius for individuals, `7px` for corporate entities** — the shape carries the `kind`.
- Name 15px/600; a `kind` chip (`--raised`/`--muted`): "Individual" or "Corporate entity"; a state chip: **Active** (`--good`) or **Ceased** (`--neutral`).
- Meta line 12.5px `--muted`: `British · resident England · born Aug 1974` for individuals, `Registered in England and Wales · 07741205` for entities.
- Dates, Mono 11px `--dim`: `Notified 06 Apr 2016`, or `Notified … · ceased 14 Feb 2020`. **On mobile this takes `width: 100%` and left-aligns onto its own line** — otherwise it collides with the chips and forces the name to wrap.

**Body** `grid-template-columns: 1fr 320px` desktop, `1fr` mobile.

_Left — Nature of control._ Mono 9.5px label, then a row per entry in `natures_of_control`: human-readable label 13px `--text-2` (flex 1) · `74×5px` bar · the **declared band** right-aligned in a `62px` Mono 11.5px/500 column.

Render bands, never invented precision:

| API value                               | Label      | Bar fill |
| --------------------------------------- | ---------- | -------- |
| `…-25-to-50-percent`                    | `25–50%`   | 37%      |
| `…-50-to-75-percent`                    | `50–75%`   | 62%      |
| `…-75-to-100-percent`                   | `75–100%`  | 100%     |
| `right-to-appoint-and-remove-directors` | `Absolute` | 100%     |

Bar and label colour follow the band: 25–50 `--good`, 50–75 `--warn`, 75–100 and Absolute `--bad`. **Every entry on a ceased PSC is `--neutral`** regardless of band.

_Right._ For corporate entities, an "Identification" block — four Mono label/value rows from `identification`: Legal form, Governing law, Place registered, Registration number. For individuals, an "Also an officer" block: a `9px 11px` `--band` card with a `24px` avatar, a line like "Director since 14 Mar 2013", and a chevron to that officer's profile. The register does not join PSCs to officers, so this is a name match — only render it on a confident match.

**Register statements** panel at the bottom: label/value rows for the PSC statement and where the register is kept. Populate from `/company/{n}/persons-with-significant-control-statements` for companies that file a statement instead of naming a PSC; the prototype shows placeholder copy.

### 8. Network _(new)_

Intro copy differs by viewport — desktop mentions ring size, mobile does not, because mobile has no rings:

- Desktop: _"Every company the five officers of Northgate Millworks also hold appointments at. Ring size is that company's risk score."_
- Mobile: _"Every company the five officers of Northgate Millworks also hold appointments at, grouped by officer."_

Right-aligned Mono 10.5px `--faint` cost readout: `5 officers · 24 requests`. **A 2-hop toggle was designed and deliberately cut** — it multiplies into hundreds of requests. Do not reinstate it without an explicit opt-in and a shown request count.

**Desktop — force-free radial graph.** Container `position: relative`, `420px` high, `1px solid var(--border)`, `8px` radius, `#101317` background with a dot grid: `radial-gradient(#1a1e24 1px, transparent 1px)` at `background-size: 22px 22px`.

Edges: one absolutely-positioned SVG filling the container, `viewBox="0 0 100 100"`, `preserveAspectRatio="none"`, `<line>` per edge with `vector-effect="non-scaling-stroke"`. Company→officer edges `#2f6b7d` at `1.4`; officer→company edges `#242a32` at `1`, or `rgba(212,97,75,0.5)` when the target scores 60+.

Nodes: absolutely positioned at percentage coordinates, `transform: translate(-50%, -50%)`, `130px` wide, centred column, `6px` gap — a circle above a 10.5px centred label.

| Node            | Size                            | Fill       | Ring         | Badge                               |
| --------------- | ------------------------------- | ---------- | ------------ | ----------------------------------- |
| Subject company | `58px`                          | `--accent` | `#7fd0e5`    | score, Mono 17px/700 `--accent-ink` |
| Officer         | `38px`                          | `--raised` | `--muted`    | initials, Mono 11px/700             |
| Linked company  | `34px`, or `44px` if score ≥ 60 | `--raised` | score colour | score, Mono 12px/700                |

Desktop positions (`left%`, `top%`): subject `50,44`; officers `26,26` · `26,74` · `74,26` · `74,74` · `50,88`; linked companies `8,10` · `8,46` · `8,86` · `92,10` · `92,46` · `92,86`.

**Legend** is a separate row **below** the graph, not overlaid on it — `10px 14px`, `1px solid var(--border)`, `7px` radius, `--surface`, wrapping. Four Mono 10px uppercase items: This company · Officer · High risk · High-risk path. **Desktop only** — it describes the graph.

**Mobile — grouped list instead of the graph.** The radial layout cannot hold at 390px: the legend alone measured 295px inside a 358px canvas, and node labels collided with each other and with it. Do not try to shrink the graph. Render a panel with one group per officer:

- Group header `12px 14px`, `--panel-head`: `28px` circular `--raised` avatar with a `2px solid var(--muted)` ring and Mono 10px/700 initials; name 13.5px/500; Mono 10.5px uppercase `--dim` sub-line `{role} · {n} other companies`.
- Child rows `11px 14px 11px 26px`, `1px solid var(--hairline)` top border: a `6px` status dot in the score colour · company name 13px `--text-2` · score Mono 13px/700 in the score colour · chevron.
- Officers with no other appointments render "No other appointments" 12.5px `--dim`.

**Linked companies table** below, both viewports:

```
desktop  grid-template-columns: 1fr 110px 92px 14px
mobile   grid-template-columns: 1fr 14px
```

Name 13.5px/500 with `via {officer names}` 12px `--muted` beneath; status chip; score bar + value; chevron.

## 9. Officer profile

`52px` `10px`-radius avatar with Mono 17px/700 initials · h1 30px/600 · metadata row: `Born` + Mono `Aug 1974` · nationality and residence · occupation. A ghost **Network** button top-right.

**Stat cards**, `repeat(4, 1fr)` desktop / `1fr 1fr` mobile, `12px` gap. Each `13px 15px`, `--surface`, `1px solid var(--border)`, `8px` radius: Mono 9.5px uppercase `--faint` label, then a Mono 21px/700 value beside a 12px `--muted` note. Cards: Appointments `5` "across 5 companies" · Currently active `3` (`--good`) "as director / secretary" · Highest linked risk `68` (`--bad`) "Hargreaves Joinery" · First appointment `2005` "21 years of history".

**Appointments** panel, header with a "Sort by risk" accent action.

```
desktop  grid-template-columns: 1.6fr 120px 90px 100px 14px
mobile   grid-template-columns: 1fr 14px
```

Company name 14px/500 — with an accent `--accent-tint` "Current view" chip when it matches the company the profile was opened from — over Mono 12px number · dot · role. Then Mono appointed date over `to {resigned}` or `present`; a state chip; a score bar + value; chevron.

**Documents naming this officer** panel. Header label plus a 12px `--dim` explanation: _"Matched from the cached filing history of Northgate Millworks by surname and forename."_ Rows `13px 16px`, wrapping: a Mono document-type chip · title 13.5px/500 over a 12px `--muted` subtitle · Mono 12px date · a `28px` ghost PDF button.

> Keep the existing name-matching logic in `OfficerProfile.jsx` — mandatory surname match plus at least one significant forename. It is deliberately conservative and the copy above tells the user it is a match, not a guarantee.

**Officer ID extraction differs by source** and this is an existing trap: `officer.links?.self?.split('/')[2]` from search results, but `officer.links.officer.appointments.split('/')[2]` from a company's officer list. Normalise this into one helper during the rebuild.

## 10. Screening · build list

`/screening/new`. Replaces the `mode === 'bulk'` branch in `App.jsx`. `18px` gap.

Heading "New screening list" 22px/600; sub _"Paste, drop or search. Every line is resolved to a real company before anything runs."_

**Two input panels**, `1fr 1fr` desktop / `1fr` mobile, `14px` gap.

_Paste panel_ — `1px dashed var(--border-focus)`, `8px` radius, `rgba(75,184,212,0.04)` background, `18px 18px 14px`. Mono 9.5px uppercase `--accent` label "PASTE A LIST" with a `15px` `list` icon. Textarea styled as Mono 12.5px, `line-height: 1.85`, `--text-3`, `min-height: 108px`, with a pulsing accent caret. Footer above a `1px solid var(--border)` rule: 12px `--dim` _"Names, numbers, commas, tabs or newlines — all fine."_ and an accent "or drop a CSV" affordance with a `download` icon.

Accept a paste or drop and split on newlines, commas and tabs. This replaces the current `handleBulkInputChange`, which split on `/[\n,]+/` and immediately converted fragments to chips with no verification.

_Search panel_ — `--surface`, `1px solid var(--border)`, `18px`. Mono label "OR ADD ONE AT A TIME". A `36px` input, then a typeahead list in a `--band` panel with `--border-strong` border: rows `10px 12px` with a `15px` `plus`-in-a-box add control, name 13px/500 over Mono 11px `{number} · {place}`, and a status chip. First row highlighted `rgba(75,184,212,0.06)`.

**Resolution table.** The core of the improvement. Header `12px 16px` with the line count and three Mono 11px legend counts, each with a `7px` dot: `3 matched` (`--good`), `1 ambiguous` (`--warn`), `1 not found` (`--bad`).

```
desktop  grid-template-columns: 190px 13px 1fr 110px 13px
mobile   grid-template-columns: 1fr 1.4fr 74px 13px
gap: 14px; padding: 13px 16px
```

- Col 1: the raw input line, Mono 12.5px `--dim`, truncated.
- Col 2 _(desktop)_: a `13px` `arrow-right` in `#3a414b`.
- Col 3: the resolved company 13.5px/500 + a state chip, over a Mono 11.5px `--muted` reason line.
- Col 4: a contextual action, right-aligned, 12.5px.
- Col 5: a `13px` `x` remove control.

Four states:

| State     | Chip        | Row background          | Reason line                                           | Action                    |
| --------- | ----------- | ----------------------- | ----------------------------------------------------- | ------------------------- |
| Matched   | `--good`    | none                    | `08472913 · Sheffield · inc. 2013 · exact name match` | "Change" (`--muted`)      |
| Duplicate | `--neutral` | none                    | `08472913 · matched by registration number`           | "Remove" (accent)         |
| Ambiguous | `--warn`    | `rgba(209,154,75,0.04)` | `No exact match — closest are shown below`            | "Search instead" (accent) |
| Not found | `--bad`     | `rgba(212,97,75,0.04)`  | `Nothing within edit distance 3 — check the spelling` | "Search" (accent)         |

Matching rules to implement:

1. An input matching `/^[A-Z0-9]{6,8}$/` is treated as a registration number and resolved via `/api/company/{n}` directly.
2. Otherwise `/api/search?q=` and compare normalised names (case-folded, punctuation and suffixes like `LIMITED` / `LTD` stripped). An exact normalised match on exactly one result → **Matched**.
3. Multiple close matches, or a best match below threshold → **Ambiguous**.
4. Nothing within the threshold → **Not found**. The "edit distance 3" copy is illustrative — use whatever threshold you actually implement and say so.
5. Two lines resolving to the same `company_number` → the second becomes **Duplicate**.

**Ambiguous rows expand inline.** A `--band` panel, `--border-strong`, `6px` radius, inset `0 16px 13px`. Header `9px 12px`, Mono 9.5px uppercase `--warn`: "PICK THE RIGHT ONE". Then radio rows `10px 12px`: a `14px` circle (`--accent` border and `6px` accent fill when selected, `#3a414b` and transparent when not), name 13px, Mono 11px `{number} · {place} · inc. {year}`, status chip.

**Footer.** 12.5px `--muted` _"Unresolved lines are skipped, not guessed."_, then Mono 11px `4 ready · ~16 requests` and a `34px` `--accent` CTA **Screen 4 companies** with an `arrow-right` icon. The request estimate is `4 × resolved count`.

## 11. Screening · results

`/screening/:runId`. `16px` gap.

Heading "Screening results" 22px/600 over `20 companies · run 25 Aug 2026, 14:12`. Actions: ghost **Re-run**, accent **Export CSV** with a `download` icon. Reuse the existing `exportToCSV` column set from `App.jsx` — it is good and covers address parts, SIC codes, director names, charge details and insolvency counts.

**Stat cards**, `repeat(4, 1fr)` / `1fr 1fr`, same construction as the officer-profile cards: High risk `3` (`--bad`) "score 60+" · Insolvency on record `2` (`--bad`) "companies" · Outstanding charges `19` (`--warn`) "across 11 companies" · Median score `38` "moderate".

**Results table** with a real header row (`11px 16px`, `--panel-head`, Mono 9.5px uppercase `--dim`):

```
desktop  grid-template-columns: 1.9fr 100px 62px 56px 66px 130px 13px
mobile   grid-template-columns: 1fr 80px 13px
```

Columns: Company · Status · Charges · Insolv. · Officers · `Risk ↓` · chevron. Numeric columns right-aligned, Mono 12.5px. Charges colour: `--bad` above 2, `--warn` at 1–2, `--muted` at 0. Insolvency: `--bad` when non-zero. Risk is a flexing bar plus the value in a `20px` right-aligned column. Default sort is risk descending; all columns sortable client-side.

**Mobile** keeps company + score + chevron only, with a `32px` bar.

**Footer:** `8 of 20 shown` left; right, a `12px` `--good` check icon and `20 of 20 fetched · 80 requests · 41s`.

**Progress state** during the run: reuse the loading pattern below, with per-company rows filling in as each completes. Fetch sequentially with the existing polite delay, not `Promise.all` across the whole list.

## Loading state

Not a spinner-and-centred-text screen. Shown on the company page beneath the header.

- A status line: `14px` spinning `loader-circle` in `--accent` + Mono 11.5px `--muted` `Fetching filing history — 412 of ~1,280 loaded`, with the live count in `--text`.
- A `3px` progress bar, `--raised` track, `--accent` fill.
- Then skeleton rows in a panel: `16px` padding, `1px solid var(--hairline)`, `pulse 1.5s ease-in-out infinite`. Each row a fixed `76×10px` `--border` block, a variable-width `10px` `--raised` block (54%, 72%, 41%, 63%, 80%, 48%), and a `66×24px` block right-aligned.

This is the answer to "search feels slow" — the count, the proportion and the shape of what is coming are all visible.

## Error states

Not drawn in the prototype; implement consistently with the design language:

- **Panel-level failure** — keep the panel chrome, replace the body with a centred 13px `--muted` message and a ghost "Retry" button.
- **Upstream 401** (missing or bad `COMPANIES_HOUSE_API_KEY`) — a full-width `--bad-tint` bar with `1px solid rgba(212,97,75,0.28)`: "Companies House rejected the request — check the API key."
- **Rate limited (429)** — `--warn-tint` bar naming the limit and a countdown: "Rate limit reached — 600 requests per 5 minutes. Retrying in 42s."
- **404 on insolvency or charges is NOT an error.** The proxy already normalises these to `{ cases: [] }` / `{ items: [] }` because Companies House reports "none on record" as a 404. Do not convert these to error paths.
- `ErrorBoundary` stays wrapped around the charges view as it is today, and should be extended to each tab panel.

---

# Responsive rules

Full parity — every screen works at every width, with no feature removed except the two noted (search-result risk scores, and the Network graph becoming a list).

**Single breakpoint: 768px**, matching the app's existing one. The prototype's `DESKTOP / MOBILE 390` toggle is a harness; implement as media queries or a width hook.

**Delete these from `index.css`.** They are the attribute-selector hacks the redesign exists to remove:

```css
div[style*='grid-template-columns'] { grid-template-columns: 1fr !important; }
div[style*='fixed']                 { padding: 0 !important; }
div[style*='fixed'] > div.glass-panel { … }
.filing-item, .filing-date-col, .filing-action-col, .responsive-flex { … }
```

Along with `.glass-panel`, `.toggle-group`, `.toggle-btn`, `.badge-*`, and the `header h1` font-size overrides. Every one of those is superseded.

What changes below 768px:

| Aspect                                        | Desktop                            | Mobile                                    |
| --------------------------------------------- | ---------------------------------- | ----------------------------------------- |
| Navigation                                    | 60px icon rail                     | bottom tab bar, wordmark into the top bar |
| Page gutter                                   | 22px                               | 16px                                      |
| Page h1                                       | 30px                               | 24px                                      |
| Two-column panel grids                        | `1fr 1fr`                          | `1fr`                                     |
| Risk band                                     | `230px 1fr`, 5 factor cells across | stacked, factors as rows                  |
| Band divider                                  | vertical, `border-right`           | horizontal, `border-bottom`               |
| Metadata rows with `·` dots                   | `row`, 12px gap, dots shown        | `column`, 3px gap, **dots removed**       |
| Table middle columns                          | shown                              | dropped to name + key metric + chevron    |
| Officer cards                                 | `auto-fill minmax(330px, 1fr)`     | `1fr`                                     |
| Charge body                                   | `300px 1fr`                        | `1fr`                                     |
| PSC body                                      | `1fr 320px`                        | `1fr`                                     |
| PSC header date                               | inline right                       | `width: 100%`, own line, left-aligned     |
| Filing row meta                               | columns 3 and 4                    | third line inside the title column        |
| Network                                       | radial graph + overlay-free legend | grouped list, legend hidden               |
| `⌘K` hint, "searching" label, CH button label | shown                              | hidden                                    |
| Stat cards                                    | `repeat(4, 1fr)`                   | `1fr 1fr`                                 |

**Two rules that are easy to get wrong:**

1. Any horizontally scrolling row (tab rail, category chips) needs `scrollbar-width: none` and `-ms-overflow-style: none`. Without it the scrollbar renders on top of the labels at narrow widths and cuts the text mid-glyph.
2. Dot separators must be _removed_, not wrapped. A `flex-wrap` row of `text · text · text` leaves orphaned dots at line ends. Switch the container to `column` and drop the dot elements.

---

# State and data

## Client state

Per-route, no global store needed beyond a cache — consistent with the existing "no state library" architecture, but `App.jsx`'s ~13 `useState` hooks should not be recreated. Suggested shape:

- **Route params** carry `company_number`, `officerId`, `runId`. They are the navigation state. Do not shadow them in component state.
- **Search:** `query`, `searchType` (`'company' | 'officer'`), `results`, `status` (`'idle' | 'searching' | 'done' | 'error'`), `totalResults`. Keep the 300ms debounce and the click-outside handler.
- **Company page:** `profile`, `officers`, `insolvency`, `charges`, `psc`, `allFilings`, `loading` per resource. Fetch profile + officers + insolvency + charges in parallel on mount (as `RiskDashboard` does today); lazy-load filings on first visit to Filings, Charges or a linked officer; lazy-load PSC on first visit to Ownership; lazy-load appointments on first visit to Network.
- **Screening:** `rawInput`, `lines[]` (each `{ input, state, matched, alternates, companyNumber }`), `runProgress`, `runResults[]`.

## The filings cache — read this before touching it

`RiskDashboard` currently holds `allFilings` and passes it down to `FilingHistory`, `ChargesList` and `OfficerProfile` as `cachedFilings`, with children filling it via `onFilingsFetched`. **Each child also has its own fallback pagination loop.** If you add a consumer and forget to thread both props, you trigger a redundant full re-fetch of every filing — 13 requests for a company like the example.

The redesign adds consumers (Network, Ownership's officer cross-link). Lift this into a proper provider keyed by company number, so the cache survives tab changes and is threaded once rather than per-child. Note the current cache is lost on modal close; with routing it should live for the session.

## Pagination and rate limiting

Companies House allows **600 requests per 5 minutes**. The self-imposed delays in the codebase are deliberate:

- `FilingHistory`: `setTimeout` 200ms between pages
- `ChargesList` and `OfficerProfile`: 100ms

**Keep them, and extend the pattern to every new fan-out** (screening runs, network scoring, lazy row scoring). `items_per_page` is capped at 100 server-side because that is the API maximum.

## Payload shape differences

Two existing traps, both still relevant:

- **Search vs profile payloads differ.** Search returns `title` + `address_snippet`; the profile returns `company_name` + a `registered_office_address` object. Handle both — `company.company_name || company.title`.
- **Officer ID extraction differs by source.** See the Officer profile section above.

---

# Component plan

Suggested mapping onto the existing `client/src/` tree. Adjust to taste, but the split matters: the current `App.jsx` (686 lines) and `RiskDashboard.jsx` (605 lines) both do far too much.

| New                                | Replaces / from                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| `App.jsx`                          | router + auth gate only. Strip the search, bulk, results and modal logic out. |
| `components/AppShell.jsx`          | new — rail, top bar, breadcrumb, bottom tabs                                  |
| `pages/SearchPage.jsx`             | the `mode === 'single'` branch of `App.jsx`                                   |
| `components/ResultRow.jsx`         | replaces `CompanyCard.jsx` and `DirectorCard.jsx`                             |
| `pages/CompanyPage.jsx`            | `RiskDashboard.jsx` — header, risk band, tab rail, data fetching              |
| `components/RiskBand.jsx`          | new — gauge + factor cells / rows                                             |
| `components/tabs/OverviewTab.jsx`  | the `activeTab === 'overview'` branch                                         |
| `components/tabs/FilingsTab.jsx`   | `FilingHistory.jsx`                                                           |
| `components/tabs/ChargesTab.jsx`   | `ChargesList.jsx`                                                             |
| `components/tabs/OfficersTab.jsx`  | the officers grid in `RiskDashboard.jsx`                                      |
| `components/tabs/OwnershipTab.jsx` | **new** — PSC                                                                 |
| `components/tabs/NetworkTab.jsx`   | **new** — graph + grouped list                                                |
| `pages/OfficerPage.jsx`            | `OfficerProfile.jsx`                                                          |
| `pages/ScreeningNewPage.jsx`       | the `mode === 'bulk'` branch of `App.jsx`                                     |
| `pages/ScreeningResultsPage.jsx`   | the bulk results grid + `exportToCSV`                                         |
| `lib/riskScore.js`                 | **new** — see `RISK-MODEL.md`                                                 |
| `lib/formatFiling.js`              | **new** — consolidates the duplicated `formatFiling` / `formatDescription`    |
| `lib/officerId.js`                 | **new** — normalises the two ID extraction paths                              |
| `components/Icon.jsx`              | small wrapper over `lucide-react`                                             |
| `ErrorBoundary.jsx`                | unchanged, applied per tab panel                                              |

**Retire:** `CompanyCard.jsx`, `DirectorCard.jsx` (and `CompanyCard.test.jsx` — write a `ResultRow` test in its place).

## Server changes

**None required.** Every route the design needs already exists in `server.js`, including the unused `/api/company/:companyNumber/psc`.

Two optional improvements, both worth doing given the fan-out:

1. **A small in-memory cache** on the proxy, keyed by path with a short TTL. The README currently claims aggressive caching; there is no caching layer, only the in-memory `allFilings` object on the client. A 60-second server cache would cut screening and network fan-out substantially.
2. **A `persons-with-significant-control-statements` route**, for the Ownership tab's statements panel. One route, same shape as the others, and it needs the same 404-is-success treatment.

Preserve, per the project's own notes: the regex catch-all, the `items_per_page` cap of 100, the 404-as-success handling on insolvency and charges, and the Basic-auth-with-empty-password convention (that is the Companies House convention, not a bug).

---

# Assets

**Icons: `lucide-react`**, already a dependency at `v0.563.0`. Import components directly as the current code does — `import { Search, Download } from 'lucide-react'`.

The prototype could not use the React package, so its icons are inline SVGs reconstructed from that exact package's own path data at `client/node_modules/lucide-react/dist/esm/icons/*.js`. The bundled `icons/` folder contains them as standalone SVG files, for reference only — **use `lucide-react` in the build, not these files.**

Icons used, by lucide name: `search`, `list`, `file-text`, `lock`, `building-2`, `user`, `download`, `external-link`, `copy`, `chevron-right`, `arrow-left`, `arrow-right`, `x`, `plus`, `check`, `filter`, `loader-circle`, `network`, `circle-alert`, `calendar`, `map-pin`, `gavel`, `briefcase`, `triangle-alert`, `circle-check-big`, `clock`, `shield-check`, `shield-alert`.

Standard lucide attributes throughout: `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `viewBox="0 0 24 24"`. Two exceptions: checkbox ticks use `stroke-width="3.4"`, and small inline confirmation ticks use `2.4`–`2.6`.

**Fonts:** Space Grotesk and JetBrains Mono from Google Fonts. `Inter` comes out of the font stack — it is currently first in `body`'s `font-family` but never actually loaded, so the app has been rendering in the system fallback.

**No images.** No illustrations, no logos beyond the `C` wordmark mark.I'

---

# Files in this bundle

| File                                  | What it is                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `README.md`                           | this spec                                                                                       |
| `RISK-MODEL.md`                       | the scoring algorithm — factors, weights, thresholds, derivation rules, cost                    |
| `API-AUDIT.md`                        | endpoint-by-endpoint feasibility, fan-out costs, data gaps, unused endpoints                    |
| `SCREENSHOTS.md`                      | manifest mapping each screenshot to its screen                                                  |
| `screenshots/`                        | 12 desktop + 5 mobile captures, harness hidden                                                  |
| `Compendium.dc.html`                  | **the redesign.** Open in a browser; bottom bar switches screens, right button toggles viewport |
| `Twilight Universe - Current.dc.html` | the existing app recreated from source, for comparison                                          |
| `icons/`                              | lucide SVGs, reference only — use `lucide-react`                                                |

The screenshots are viewport captures of the top of each screen. **Where a screenshot and the HTML disagree, the HTML is correct** — several screens run well below the fold.

Both HTML files are self-contained apart from the Google Fonts link and, for the recreation, nothing else. They are design references, not build targets.

---

# Suggested build order

1. Tokens into `index.css`; delete the glass classes and the `!important` attribute hacks. Load the two fonts.
2. Router + `AppShell` + the login gate. Verify Back works and a company URL deep-loads before building any screen content.
3. `lib/riskScore.js` against `RISK-MODEL.md`, with unit tests — the example company must score 32. Vitest is already set up in `client/`.
4. `CompanyPage` header + `RiskBand` + tab rail. This is the spine; everything else hangs off it.
5. Overview, then Filings (port `FilingHistory` largely as-is), then Charges (with the charge-code document matching fix).
6. Officers, then Officer profile.
7. Ownership. New, but self-contained and the endpoint is already proxied.
8. Search page and `ResultRow`, with lazy score fetching.
9. Screening: build-list resolution flow, then results.
10. Network last — it is the most expensive and the least essential.
11. Responsive pass at 390px across all eleven screens. Then `npm run format` and `/verify` (build + lint + test) before deploying.

A note on the last step: there is no CI, and `client/dist` is gitignored but is what `npm start` serves — `npm start` without a prior `npm run build` errors on every route.
