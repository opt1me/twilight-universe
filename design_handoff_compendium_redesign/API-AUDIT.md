# API audit

Every screen in this redesign was checked against the Companies House Public Data API and against the routes already proxied in `server.js`.

**Headline: no new proxy routes are required.** Every call the design needs already exists in `server.js`, including `/api/company/:n/psc`, which is currently proxied but unused by the client.

## Routes already in server.js

| Client route                     | Upstream                                        | Used by                               |
| -------------------------------- | ----------------------------------------------- | ------------------------------------- |
| `/api/search?q=`                 | `/search/companies`                             | Search, screening resolution          |
| `/api/search/officers?q=`        | `/search/officers`                              | Search (officer mode)                 |
| `/api/company/:n`                | `/company/{n}`                                  | Company header, particulars, risk     |
| `/api/company/:n/officers`       | `/company/{n}/officers`                         | Officers tab, risk, network           |
| `/api/company/:n/insolvency`     | `/company/{n}/insolvency`                       | Risk, overview                        |
| `/api/company/:n/charges`        | `/company/{n}/charges`                          | Charges tab, risk                     |
| `/api/company/:n/filing-history` | `/company/{n}/filing-history`                   | Filings tab, punctuality, charge docs |
| `/api/company/:n/psc`            | `/company/{n}/persons-with-significant-control` | **Ownership tab (new)**               |
| `/api/officer/:id/appointments`  | `/officers/{id}/appointments`                   | Officer profile, network              |
| `/api/document/:id/content`      | document-api                                    | PDF view, ZIP download                |

## Fully supported — read straight from the API

**Company header and particulars.** `company_name`, `company_number`, `company_status`, `company_status_detail`, `type`, `date_of_creation`, `registered_office_address`, `sic_codes`, `accounts.next_due`, `accounts.overdue`, `accounts.next_made_up_to`, `accounts.last_accounts.made_up_to`, `accounts.last_accounts.type`, `accounts.accounting_reference_date`, `confirmation_statement.next_due`, `confirmation_statement.overdue`.

**Officers.** Name, `officer_role`, `appointed_on`, `resigned_on`, `nationality`, `country_of_residence`, `occupation`, `date_of_birth` (month + year only — never a full DOB, the design reflects this), `links.officer.appointments`.

**Charges.** `charge_code`, `classification.description`, `persons_entitled[].name`, `status`, `created_on`, `delivered_on`, `satisfied_on`, `particulars`.

**Filing history.** `date`, `category`, `subcategory`, `description`, `description_values`, `type`, `pages`, `paper_filed`, `barcode`, `transaction_id`, `links.document_metadata`, and `total_count` on the list envelope. The "1,280 filings", "892 with documents" and "23 pages" figures in the mockups are all real derivable numbers.

**PSC.** `name`, `kind`, `natures_of_control`, `notified_on`, `ceased_on`, `nationality`, `country_of_residence`, `date_of_birth`, `address`, and for corporate entities `identification.{legal_form, legal_authority, place_registered, registration_number, country_registered}`. List envelope carries `active_count`, `ceased_count`, `total_results`.

**Officer appointments.** `appointed_to.company_name`, `appointed_to.company_number`, `officer_role`, `appointed_on`, `resigned_on`.

## Supported, but computed client-side

| Design element                        | How                                                                                                                                                                                                                                                  |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Risk score and all five factors       | Derived. Full spec in `RISK-MODEL.md`.                                                                                                                                                                                                               |
| `+5d vs deadline` badge on filings    | Filing `date` minus (`description_values.made_up_date` + 9 months). Needs the 21-month first-accounts exception — see `RISK-MODEL.md`.                                                                                                               |
| `+3y 6m vs event date` badge          | Filing `date` minus `description_values.termination_date` / `resignation_date`.                                                                                                                                                                      |
| Charge → PDF match                    | Match `charges[].charge_code` against `description_values.charge_number` on `category: 'mortgage'` filings. **This replaces the current date-matching in `ChargesList.findChargeDocument`, which silently finds nothing when dates do not line up.** |
| "Small · unaudited" accounts category | "Small" from `accounts.last_accounts.type`; "unaudited" only from the accounts filing `description` string.                                                                                                                                          |
| Screening resolution states           | Client-side comparison of `/search/companies` results against each input line. See README for the matching rules.                                                                                                                                    |
| Nature-of-control percentage bars     | Rendered from the declared band in `natures_of_control` (e.g. `ownership-of-shares-50-to-75-percent`). **Bands only — never render an exact percentage, the register does not hold one.**                                                            |
| Sorting, medians, bulk stats          | All client-side over already-fetched results.                                                                                                                                                                                                        |
| Recent searches                       | `localStorage`. No API.                                                                                                                                                                                                                              |

## Expensive — needs a fan-out budget

Rate limit is **600 requests per 5 minutes**, self-imposed pagination sleeps already exist in the codebase (200ms in `FilingHistory`, 100ms in `ChargesList` and `OfficerProfile`). Keep them and extend the pattern to any new fan-out.

| Feature                               | Requests                                       | Mitigation                                                                                                                         |
| ------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Risk score per search result          | 4 × rows                                       | Score lazily — on scroll into view, or on demand. Do not block first paint of the results table.                                   |
| Screening run, 20 companies           | ~80                                            | Already surfaced in the UI as a progress readout. Sequential with a delay, not `Promise.all` over the whole list.                  |
| Network tab                           | 5 officer calls + 4 × ~6 linked companies ≈ 29 | Shown in the UI as `5 officers · 24 requests`. Fetch officer appointments first, render the graph uncoloured, then fill in scores. |
| Officer profile "highest linked risk" | 4 × appointments                               | Same lazy approach.                                                                                                                |

**A 2-hop network view was designed and then deliberately cut** — it multiplies into hundreds of requests. If it is ever added it must be explicit and opt-in, with the request count shown before it runs.

## Genuine data gaps to handle in the UI

**Charge history is incomplete.** The register shows all outstanding and part-satisfied charges, but satisfied charges only since 1 January 1987. Older satisfied charges are absent. Never label a count as "all charges ever" — the design says "on record".

**Pre-2003 documents may not be downloadable.** Document images are free from 2003 onward. Paper documents registered before 2003 require scanning and are only available from the Companies House Contract Centre at £3 each. Filings without `links.document_metadata` must render the "no document" state rather than a broken download — the existing `FilingHistory.jsx` already does this correctly and the redesign keeps it.

**Northern Ireland companies registered before 1 October 2009** have charge information only in the filing history, not the charges endpoint.

**PSC data quality is uneven.** Plenty of companies have a PSC notified years ago and never updated, and cessations are not always filed promptly. This is why the Ownership tab shows `notified_on` as prominently as the name — do not let it read as current verified truth.

**Officer date of birth is month and year only.** Any UI that implies a full date is wrong.

## Available and not yet used

**Disqualified officers register.** `/disqualified-officers/natural/{id}` and `/search/disqualified-officers`. A disqualification is the single strongest risk signal in the public register. Not in this design because linking a disqualification to an officer is **name-based matching, not a clean ID join** — it would need an explicit "possible match, verify manually" treatment rather than being folded silently into the score. Worth a follow-up conversation.

**Company `previous_company_names`** on the profile. Frequent renaming is a recognised risk marker and is one field away.

**PSC statements** (`/company/{n}/persons-with-significant-control-statements`) for the case where a company files a statement instead of naming a PSC. The Ownership tab has a "Register statements" panel ready for this; it currently renders placeholder copy.
