# Screenshot manifest

Captured from `Compendium.dc.html` with the prototype harness hidden. Each is a **viewport capture at the top of the screen** — for anything below the fold, open the HTML file itself, which is the authoritative reference.

## Desktop (≥768px)

| File            | Screen                 | Notes                                                                                                        |
| --------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------ |
| `01-screen.png` | Login gate             | Card, masked input, footer disclaimer                                                                        |
| `02-screen.png` | Search                 | Type toggle, in-flight search state, results table with risk column, recent chips                            |
| `03-screen.png` | Company · Overview     | Header, risk band with five factor cells, provenance line, tab rail, particulars + charges + officers panels |
| `04-screen.png` | Company · Filings      | Filter row, selection bar, rows with doc-type and derived-lateness chips                                     |
| `05-screen.png` | Company · Charges      | Status filter, per-charge panels with the charge-code document button                                        |
| `06-screen.png` | Company · Officers     | Card grid, `auto-fill minmax(330px, 1fr)`                                                                    |
| `07-screen.png` | Company · Ownership    | PSC cards, nature-of-control bands, corporate identification block                                           |
| `08-screen.png` | Company · Network      | Radial graph, legend row below the canvas, linked-companies table                                            |
| `09-screen.png` | Officer profile        | Stat cards, appointments table with cross-company risk, matched documents                                    |
| `10-screen.png` | Screening · build list | Paste panel, typeahead panel, resolution table with an expanded ambiguous row                                |
| `11-screen.png` | Screening · results    | Stat cards, sortable table sorted by risk descending                                                         |
| `12-screen.png` | Loading state          | Progressive fetch counter, progress bar, skeleton rows                                                       |

## Mobile (390px)

| File            | Screen                 | Notes                                                                   |
| --------------- | ---------------------- | ----------------------------------------------------------------------- |
| `13-screen.png` | Company · Overview     | Stacked metadata (no dot separators), risk band as rows, bottom tab bar |
| `14-screen.png` | Company · Filings      | Date, category and PDF link collapsed onto a third line                 |
| `15-screen.png` | Company · Network      | **Grouped list, not the graph** — see README for why                    |
| `16-screen.png` | Company · Ownership    | PSC header with the date on its own full-width line                     |
| `17-screen.png` | Screening · build list | Paste and search panels stacked, resolution table at 4 columns          |

The prototype's `DESKTOP / MOBILE 390` toggle and bottom screen switcher are harness controls and were hidden for these captures. They are not features — do not build them.
