# Risk score specification

The score is a **heuristic derived from public register data**. It is not a credit rating and must never be presented as one. The provenance line under the risk band is part of the design, not optional chrome.

## Shape

- Integer **0–100**. Higher = riskier.
- Sum of five factor scores, each capped at its own maximum.
- Band label from the total:

| Total  | Label      | Colour    |
| ------ | ---------- | --------- |
| 0–24   | `Low`      | `#57b98a` |
| 25–59  | `Moderate` | `#d19a4b` |
| 60–100 | `High`     | `#d4614b` |

Each **factor** is coloured independently by its own fill ratio, using the same three thresholds applied to `points / max`:

| Fill    | Colour    |
| ------- | --------- |
| 0–24%   | `#57b98a` |
| 25–59%  | `#d19a4b` |
| 60–100% | `#d4614b` |

## Factors

Total maximum is 100: 30 + 25 + 20 + 15 + 10.

### 1. Company status — max 30

From `companyProfile.company_status` and `company_status_detail`.

| Condition                                                                           | Points |
| ----------------------------------------------------------------------------------- | ------ |
| `active`, no status detail                                                          | 0      |
| `active` with `company_status_detail` indicating strike-off action                  | 22     |
| `voluntary-arrangement`, `administration`, `insolvency-proceedings`, `receivership` | 30     |
| `liquidation`                                                                       | 30     |
| `dissolved`, `closed`, `converted-closed`                                           | 30     |
| anything else / unknown                                                             | 12     |

Display detail examples: `"Active, no strike-off action"`, `"Active — first Gazette notice for compulsory strike-off"`, `"In liquidation since 12 Mar 2024"`.

### 2. Insolvency history — max 25

From `/company/{n}/insolvency`. **A 404 means "none on record" and is a success case** — the existing proxy already normalises this to `{ cases: [] }`. Do not change that.

| Condition                                     | Points |
| --------------------------------------------- | ------ |
| No cases                                      | 0      |
| Any case, all with `dates` older than 6 years | 14     |
| Any case within the last 6 years              | 22     |
| Any case with no end date (ongoing)           | 25     |

Display detail: `"No cases on record"` / `"1 case — creditors' voluntary liquidation, 04 Feb 2021"`.

### 3. Secured lending — max 20

From `/company/{n}/charges` (404 → `{ items: [] }`, also already handled).

Count `outstanding` = items where `status` does **not** contain `satisfied`. Note the API returns both `satisfied` and `fully-satisfied`, so the test must be `status?.includes('satisfied')` — this is an existing gotcha in `ChargesList.jsx`.

| Outstanding charges | Points |
| ------------------- | ------ |
| 0                   | 0      |
| 1                   | 8      |
| 2                   | 14     |
| 3                   | 18     |
| 4+                  | 20     |

Add **+2 (still capped at 20)** if any outstanding charge was `created_on` within the last 12 months — recent security is the more meaningful signal.

Display detail: `"2 outstanding charges, most recent Oct 2023"`.

**Caveat to surface in the UI:** the register only shows outstanding and part-satisfied charges, plus satisfied charges since 1 January 1987. Label counts as "on record", never "ever".

### 4. Filing punctuality — max 15

Two inputs. The first is authoritative, the second is derived.

**Authoritative** — from `companyProfile`:

- `accounts.overdue` (boolean) and `accounts.next_accounts.overdue`
- `confirmation_statement.overdue` (boolean)

| Condition                          | Points                            |
| ---------------------------------- | --------------------------------- |
| Accounts overdue now               | 15                                |
| Confirmation statement overdue now | 11                                |
| Neither overdue                    | fall through to the derived check |

**Derived** — historic lateness from filing history. For each `category: 'accounts'` filing, compute:

```
deadline = description_values.made_up_date + 9 months     // private company
lateness = filing.date - deadline
```

Then score on the worst of the last three accounts filings:

| Worst lateness   | Points |
| ---------------- | ------ |
| On time or early | 0      |
| 1–30 days        | 8      |
| 31–90 days       | 11     |
| 90+ days         | 14     |

**First-accounts exception, do not skip this.** First accounts are due **21 months from incorporation** for a private company (18 for public), _or 3 months from the accounting reference date, whichever is longer_. Applying the flat 9-month rule to a first filing will report almost every company as wildly late. Detect the first accounts filing (earliest `accounts` category, or `made_up_date` within ~21 months of `date_of_creation`) and use the 21-month rule for it.

Public companies get 6 months, not 9. Read the company type from `companyProfile.type`.

Display detail combines both: `"Not overdue now. 2024 accounts filed 5 days past the 9-month deadline"`.

### 5. Officer turnover — max 10

From `/company/{n}/officers`. Count officers with `resigned_on` within the last 5 years, against total officers ever listed.

| Resigned in 5y / total                  | Points |
| --------------------------------------- | ------ |
| 0                                       | 0      |
| under 25%                               | 4      |
| 25–50%                                  | 6      |
| over 50%                                | 9      |
| All directors resigned and not replaced | 10     |

Display detail: `"2 of 5 officers resigned in the last 5 years"`.

## Worked example — the value shown throughout the mockups

Northgate Millworks Limited, `08472913`:

| Factor             | Points  | Detail string                                                         |
| ------------------ | ------- | --------------------------------------------------------------------- |
| Insolvency history | 0 / 25  | No cases on record                                                    |
| Company status     | 0 / 30  | Active, no strike-off action                                          |
| Secured lending    | 18 / 20 | 2 outstanding charges, most recent Oct 2023                           |
| Filing punctuality | 8 / 15  | Not overdue now. 2024 accounts filed 5 days past the 9-month deadline |
| Officer turnover   | 6 / 10  | 2 of 5 officers resigned in the last 5 years                          |
| **Total**          | **32**  | **Moderate**                                                          |

Note the factor display order in the band is **Insolvency, Status, Secured lending, Punctuality, Turnover** — not descending by weight. Keep that order; it reads worst-case-first.

## Cost

A full score needs 4 calls: profile, officers, insolvency, charges. Punctuality also needs filing history, which is paginated at 100/page — for a company with 1,280 filings that is 13 more calls. **Score punctuality from `category: 'accounts'` only** (a couple of pages at most) rather than pulling the whole history, unless the full history is already cached for that company.

Companies House allows 600 requests per 5 minutes. Budget accordingly:

- Search results: 4 calls × 5 visible rows = 20. Score lazily, on scroll or on demand.
- Screening run: 4 calls × 20 companies = 80.
- Network tab: 5 officer-appointment calls + 4 × ~6 linked companies = 29.

## Provenance copy

This exact string appears under the risk band and should survive into the build:

> Heuristic, not a credit rating. Status, insolvency and charges are read from the register; punctuality is derived by comparing filing dates against statutory deadlines, with the 21-month rule applied to first accounts.
