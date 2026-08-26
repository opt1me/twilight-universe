# Compendium — Home page

A follow-on task for the Compendium redesign. Everything here builds on work that is already done: the tokens, the app shell, the icon rail and the search components all exist. **This adds one page and changes one route.**

Read this whole file before starting — the route change is the part most likely to break something already built.

---

## 1. What this is

Right now `/` is the search screen: a heading, a type toggle, a search field, and an empty results area until you type. This replaces it with a **home page** — the same search, promoted and enlarged, followed by a section stating what Compendium does that the official Companies House service does not.

Two reasons it exists:

1. `/` was an empty box. The first thing you saw was a form with nothing in it.
2. Nobody using this tool occasionally remembers what it can do. Bulk ZIP download, charge-code document matching and officer networks are all invisible until you happen to click the right tab. The capability section is documentation at the front door.

It is **not** a marketing page. There is no pricing, no sign-up, no illustration, no gradient, no animated counter. See §8.

---

## 2. Route change

| Route                | Before                                          | After                                           |
| -------------------- | ----------------------------------------------- | ----------------------------------------------- |
| `/`                  | Search screen (heading, toggle, field, results) | **Home** — hero search + capability section     |
| `/search?q=…&type=…` | did not exist                                   | **Search results** — the existing search screen |

### What to change

- **Move** the existing search screen from `/` to `/search`. It keeps its own search field at the top, now pre-filled from the `q` param, so refining a search doesn't need a trip back to home.
- Read `q` and `type` from the query string. `type` is `company` (default) or `officer`.
- **Add** `HomePage` at `/`.
- Submitting the hero search navigates to `/search?q={encoded}&type={type}`. Do not submit on empty.
- **`/?company=08472913` must still redirect** to `/company/08472913/overview`. Evaluate that redirect _before_ rendering home, or the deep link silently lands on the front page instead.
- The rail's **Search** item now points at `/` and is active on both `/` and `/search`.
- **The `C` wordmark becomes a link to `/`** — both instances: the mark at the top of the desktop icon rail, and the mark in the mobile top bar. Add `cursor: pointer` to both.
- **Hide the top-bar search field on `/`.** The hero search is directly below it; two search fields on one screen is a bug, not a convenience. Everywhere else it behaves as already built.
- No breadcrumb on `/` — same as the old search screen.

### Files

| File                                           | Action                                                                |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| `client/src/pages/HomePage.jsx`                | **new**                                                               |
| `client/src/pages/SearchPage.jsx`              | move route to `/search`, read `q` / `type` from the query string      |
| `client/src/App.jsx` (or wherever routes live) | add `/`, move search, keep the `?company=` redirect ahead of both     |
| `client/src/components/AppShell.jsx`           | wordmark → `/`, hide top-bar search on `/`, Search item points at `/` |

If the type toggle and search input are not already extracted from `SearchPage`, pull them into shared components now — home and results both need them, at different sizes. One prop for the height is enough.

---

## 3. Layout

Two blocks in one scroll, inside the normal app shell. Page gutter is the established `22px` desktop / `16px` mobile.

### Hero

`max-width: 760px`, centred. Padding `44px 0 12px` desktop, `28px 0 8px` mobile.

**Wordmark lockup** — `22px` bottom margin, `12px` gap, `flex-wrap: wrap`, `align-items: center`:

- a `36px` square, `8px` radius, `--accent` background, holding an `--accent-ink` `C` in Mono 18px/700
- **`Compendium`** — 27px, weight 600, `letter-spacing: -0.02em`
- a `1px × 18px` `--border-strong` divider — **desktop only**, drop it on mobile or it orphans on the wrap
- `UK company register` — Mono 9.5px, `letter-spacing: 0.16em`, uppercase, `--dim`. On mobile give it `width: 100%` so it drops to its own line.

This is the only place the product name appears at size — everywhere else it is a 26–30px `C`. Keep it.

**Headline** — `38px` desktop / `27px` mobile, weight 600, `line-height: 1.1`, `letter-spacing: -0.025em`, `12px` bottom margin:

> Read the register properly.

**Sub** — 15px, `line-height: 1.6`, `--muted`, `max-width: 580px`, `26px` bottom margin:

> Search any UK company or officer. Everything the official service holds — scored, cross-linked, and downloadable in bulk.

Note that is an em dash, and `text-wrap: pretty`.

**Type toggle** — identical to the one on the results page. `width: fit-content`, `12px` bottom margin.

**Search field** — **`52px` high**, taller than the `46px` on the results page. This is the primary action on the page and should read that way.

- `--panel-head` background, `1px solid var(--border-focus)`, `8px` radius
- focus ring `0 0 0 3px rgba(75, 184, 212, 0.09)`
- `0 16px` padding, `12px` gap
- `18px` `search` icon in `--accent`
- placeholder 15px `--dim` — `Company name or registration number`, switching to `Officer name` when the toggle is on Officers
- `autoFocus` on mount. It is the point of the page.

**Recent row** — `16px` top margin, `10px` gap, `flex-wrap: wrap`:

- Mono 9.5px, `letter-spacing: 0.14em`, uppercase, `--faint` label: `RECENT`
- then chips: `27px` high, `0 10px` padding, `--surface`, `1px solid var(--border)`, `6px` radius, 12.5px `--text-3`, each prefixed with a Mono 10px `--faint` type tag — `CO` for companies, `OF` for officers

From `localStorage`. Cap at 4–6 entries, most recent first, de-duplicated. **Hide the entire row when there is no history** — do not render a `RECENT` label with nothing after it. Clicking a chip goes straight to `/search?q=…&type=…`.

### Capability section

`max-width: 1180px`, centred, `40px` top padding, `1px solid var(--border)` top border.

Section header — `18px` bottom margin, `flex-wrap: wrap`, `align-items: baseline`, `justify-content: space-between`:

- h2, 17px/600: _What this does that the official service doesn't_
- right-aligned, Mono 10.5px, `letter-spacing: 0.06em`, `--faint`: _Same data. Same API. Different questions answerable._

**Card grid** — `repeat(auto-fill, minmax(330px, 1fr))` desktop, `1fr` mobile, `14px` gap.

Each card: `--surface`, `1px solid var(--border)`, `8px` radius, `18px 20px 16px` padding, `display: flex; flex-direction: column; gap: 14px`.

Three parts:

1. **Head row**, `11px` gap, `align-items: center`
   - `28px` square, `7px` radius, `--accent-tint` background, containing a `15px` `--accent` lucide icon
   - title, 15px/600
   - index number pushed right with `margin-left: auto` — Mono 11px, `#3a414b`. Deliberately near-invisible; it is a rhythm device, not information.
2. **"Companies House" block**
   - label: Mono 9px, `letter-spacing: 0.12em`, uppercase, `--faint`, `5px` bottom margin
   - text: 12.5px, `line-height: 1.55`, `--dim`
3. **"Compendium" block** — `margin-top: auto` so it bottom-aligns across cards of unequal height, `13px` top padding, `1px solid var(--hairline)` top border
   - label: Mono 9px, `letter-spacing: 0.12em`, uppercase, **`--accent`**
   - text: 13px, `line-height: 1.55`, `--text-2`

**The asymmetry between blocks 2 and 3 is the whole card.** Dimmer, smaller, greyer for the limitation; brighter, larger, whiter for the capability. Do not equalise them, and do not swap the label colours.

All body copy gets `text-wrap: pretty`.

### Footer

`26px` top margin, `18px` top padding, `1px solid var(--border)` top border, two lines stacked with `6px` gap, both 12px with `line-height: 1.55`:

1. `--dim`: _Data from the Companies House Public Data API under the Open Government Licence. Compendium is not affiliated with or endorsed by Companies House._
2. `--faint`: _The register records what companies have filed, not verified fact. Risk scores are heuristics from that filed data and are not credit ratings._

**Both lines are required.** The first is an attribution obligation for using the data. The second says once, at the front door, what the risk band's provenance line says per company — and it is the line that protects you if anyone ever treats a score as a credit rating.

---

## 4. Card content

Six cards, in this order. Copy is final — use it verbatim.

### 01 · Risk scoring — icon `gauge`

**Companies House:** Facts spread across five tabs. Status here, charges there, insolvency somewhere else. No verdict, and no view of how they combine.

**Compendium:** One 0–100 score from five weighted factors — status, insolvency, secured lending, filing punctuality, officer turnover — each shown with exactly what it contributed and why.

### 02 · Bulk screening — icon `list`

**Companies House:** One company per search. No lists, no export, no way to compare a portfolio.

**Compendium:** Paste a list of names or numbers in any format. Every line is resolved to a real company — with the ambiguous ones handed back to you to pick — then scored, ranked, and exported as CSV.

### 03 · Bulk document download — icon `download`

**Companies House:** One PDF, one click, one at a time. A company with two decades of filings is an afternoon.

**Compendium:** Filter the whole filing history, select what you need, and take every PDF as a single ZIP.

### 04 · Document matching — icon `file-text`

**Companies House:** Filings for a company, appointments for a person — but never which documents actually name that person. Charges are listed without the form that registered them.

**Compendium:** Every filing naming an officer, matched across the full history by surname and forename. Every charge linked to its registration document by charge code.

### 05 · Ownership in bands — icon `pie-chart`

**Companies House:** Natures of control as raw hyphenated strings: `ownership-of-shares-50-to-75-percent`.

**Compendium:** Declared control read as bands you can scan, with corporate PSCs identified and individuals cross-linked to their officer record.

### 06 · Officer networks — icon `network`

**Companies House:** Click a director, then each of their companies, one at a time, keeping track on paper.

**Compendium:** Every company your subject's officers also sit on, in one view, each one risk-scored so the exposure is obvious.

> The prototype draws a small custom gauge glyph for card 01 (a `loader-circle` arc plus a needle). Use lucide's `gauge` instead — do not reproduce the inline SVG.

**These claims are load-bearing.** Every one describes behaviour that is either already built or specified in the main handoff. If any card describes something that ends up not shipping, cut the card. A front page that overstates the tool is worse than no front page.

---

## 5. Data and state

Almost none. This page makes **no API calls**.

```js
const [query, setQuery] = useState('');
const [searchType, setSearchType] = useState('company'); // 'company' | 'officer'
const recents = useRecentSearches(); // localStorage, read-only here
```

Submitting navigates. The capability content is a static array in the component file — it is copy, not data, and does not belong in a JSON file or a CMS.

Recent searches are **written** by the results page (on a successful search) and only **read** here. If that write does not exist yet, add it there rather than here.

---

## 6. Responsive

Single breakpoint at **768px**, matching the rest of the app.

| Aspect                | Desktop                        | Mobile                             |
| --------------------- | ------------------------------ | ---------------------------------- |
| Hero padding          | `44px 0 12px`                  | `28px 0 8px`                       |
| Headline              | 38px                           | 27px                               |
| Lockup divider        | shown                          | **hidden**                         |
| `UK company register` | inline, after the divider      | `width: 100%`, own line            |
| Card grid             | `auto-fill minmax(330px, 1fr)` | `1fr`                              |
| Navigation            | 60px icon rail, `C` at its top | bottom tab bar, `C` in the top bar |

The hero's `max-width: 760px` and the cards' `max-width: 1180px` both just collapse to the available width — no special handling needed between 768px and those widths.

**Do not** add a media query for the capability cards. `auto-fill` with a `330px` minimum already reflows 3 → 2 → 1 across the range.

---

## 7. Acceptance checklist

- [ ] `/` renders the home page; `/search?q=northgate` renders results for that query
- [ ] `/?company=08472913` still redirects to `/company/08472913/overview`
- [ ] Submitting the hero search lands on `/search?q=…&type=…`; empty submit does nothing
- [ ] The type toggle carries through to the results page
- [ ] Clicking the `C` from a company page, an officer page and the screening pages all return to `/`
- [ ] Browser Back from `/search` returns to `/`
- [ ] The rail's Search item is highlighted on both `/` and `/search`
- [ ] Only one search field is visible on `/`
- [ ] The search field is focused on load
- [ ] With `localStorage` cleared, the `RECENT` row is absent — not an empty label
- [ ] Clicking a recent chip runs that search
- [ ] At 390px: no horizontal scroll, no orphaned divider, the descriptor on its own line, cards single-column
- [ ] Cards bottom-align their Compendium block regardless of copy length
- [ ] Both footer lines present

---

## 8. Do not add

No pricing. No testimonials. No sign-up or waitlist. No hero illustration or product screenshot. No animated counters or number tickers. No gradient background. No second logo, tagline badge, or version chip — the wordmark lockup is the only branding element on the page.

This is the front door of a private internal tool. The capability section is there so that you, returning after three weeks, remember the tool can download a ZIP of every filing. That is its whole job.

---

## 9. Files in this bundle

| File                      | What it is                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------- |
| `README.md`               | this spec                                                                                         |
| `Compendium Home.dc.html` | the design reference — open in a browser, `VIEWPORT` button bottom-centre toggles desktop / 390px |
| `screenshots/01-home.png` | hero, desktop                                                                                     |
| `screenshots/02-home.png` | capability grid, desktop                                                                          |
| `screenshots/03-home.png` | footer and attribution, desktop                                                                   |
| `screenshots/04-home.png` | hero, 390px                                                                                       |
| `screenshots/05-home.png` | cards, 390px                                                                                      |

The HTML is a **design reference**, not production code — recreate it as `HomePage.jsx` following the project's existing conventions: inline `style={{}}` objects, tokens from `index.css`, `lucide-react` for icons, arrow-function const with `export default` at the bottom. The `VIEWPORT` toggle is a prototype harness control; it is not a feature.

Where a screenshot and the HTML disagree, the HTML is correct.
