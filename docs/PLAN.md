# Plan

The 13 points asked for in section 24 of [SPEC.md](SPEC.md). Written during the build; where the result differs from the first idea, this describes the result.

## 1. Starting point
The folder was empty. The parent home folder is a separate git repository, so this project has its own repository. Nothing existing was changed.

## 2. Architecture
```
Browser                                                     Server (Next.js route handlers)
file ─► checkFile ─► Web Worker (CSV / XBRL / PDF)
                         │ candidates
                         ▼
                review and confirm ─► validateDataset ─► IndexedDB
                                                          │
                         createComputer (ratios) ◄────────┤
                          │        │                      │ structured facts only
                       charts   tables                    ▼
                                              POST /api/research
                                              validate ─► recalculate ─► evidence ─► Gemini
                                                                              │ text with tokens
                                              NDJSON stages ◄── verifyReport ◄┘
report view ◄─ tokens replaced with calculated values ◄─ saved report ─► PDF / MD / JSON / CSV
```
Documents never leave the device. The server recalculates every ratio and trusts none from the browser.

## 3. Folders and routes
| Folder | Purpose |
|---|---|
| `app/[locale]/(marketing)` | Landing page |
| `app/[locale]/(app)` | workspace, companies, companies/[symbol], import, compare, revenue, profitability, debt, cash-flow, valuation, methodology, reports, watchlist, settings |
| `app/[locale]/(print)` | Print layout for PDF export |
| `app/api` | `research` (streaming), `health` |
| `lib/finance` | Types, periods, units, formulas, status rules, validation |
| `lib/data`, `workers` | Search, parsers, providers |
| `lib/ai` | Evidence, prompt, Gemini call, verifier, pipeline, template report |
| `lib/db`, `lib/export`, `lib/format` | Storage, exports, number formats |
| `components` | Landing, 3D, charts, workspace, report, pages |

## 4. Landing page
Hero, search, three statements, revenue and profit, debt and cash, valuation, risk, AI preview, methodology, steps, FAQ, closing. Every figure shown is calculated from a fictional sample and labelled.

## 5. 3D and motion
Six thin sheets, revenue and profit bars, a trend ribbon, a gold valuation ring, a data lattice and floating words without numbers. On wide screens the sheets separate into three statements while scrolling. An SVG of the same scene is the first paint and the fallback for no WebGL, lost context, render errors and data saver. On phones it stays until the first touch or scroll. Reduced motion draws one still frame.

## 6. Data sources (checked December 2026)
| Source | Permission | Decision |
|---|---|---|
| [NSE](https://www.nseindia.com/nse-terms-of-use) | Our direct request failed. A search summary of the terms says systematic or automated collection, including scraping, is banned. | No automated access. The user downloads files. |
| BSE, MCA | Terms pages refused our request (403), so they were not read. | No automated access. |
| [Yahoo](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) | Automated collection needs prior permission. | Not bundled. |
| [SEC EDGAR](https://www.sec.gov/os/webmaster-faq) | Scripted access allowed within limits. | Possible later, for US filers. |
| [AMFI list](https://www.amfiindia.com/listofgroupcompanynames), [NSE circular](https://nsearchives.nseindia.com/content/circulars/CML76592.pdf) | Public documents. | Used by hand to confirm some ISINs. |

## 7. Gemini
[`gemini-3.8-flash`](https://aistudio.google.com/docs/models/gemini-3.8-flash): listed as stable, with a free tier and structured output. Called through `@google/genai` with a JSON schema and no tools. It falls back to `gemini-3.5-flash-lite` when overloaded; see [PROGRESS.md](PROGRESS.md) for the live results.

## 8. Calculation conventions
As in section 10 of the spec, and shown on the Methodology page. Two additions are in [DECISIONS.md](DECISIONS.md): how EBIT is derived, and what happens when exceptional items are not reported.

## 9. Translation
English, Hindi and Telugu message files with identical keys, checked by a test. Terms follow [messages/glossary.md](../messages/glossary.md). Ratio names stay in Latin script. Native review is still needed.

## 10. Security and validation
Zod on every boundary, content checked against file extension, XML with declarations refused, limits on size, rows, pages and depth, same-origin check, body limit, best-effort rate limit, nonce-based Content Security Policy, and spreadsheet formula escaping.

## 11. Tests
Vitest for units and integration, Playwright with axe against a production build, a separate live Gemini test, and a search of client files for the key.

## 12. Phases, risks, versions
Phases follow section 22 of the spec. Main risks: exchange file formats that differ from our mapping, and translated financial terms. Exact versions are pinned in `package.json` and `package-lock.json`.

## 13. Decisions needed
1. One real non-financial XBRL file and one real bank file, to test the mappings.
2. A Gemini key, if the AI report should be tested live.
3. Native review of the Hindi and Telugu disclaimers and terms.
4. Whether to deploy, and to which Vercel account.
