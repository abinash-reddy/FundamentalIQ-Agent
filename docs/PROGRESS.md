# Progress

Last updated 26 December 2026. All seven phases are built and live at https://fundamentaliq-agent.vercel.app. Items marked NOT TESTED still need real files, other devices or a person.

## Phases
| Phase | State | Gate result |
|---|---|---|
| 0 Plan | Done | [PLAN.md](PLAN.md). The owner approved all phases. |
| 1 Setup, themes, languages | Done | Lint, types and build pass. Three languages and two themes checked at both widths. |
| 2 3D and landing page | Done | Budgets measured below. WebGL-off, reduced-motion and touch tests pass. |
| 3 Data and importers | Done, with synthetic files | CSV, XBRL, PDF and typed values work from file to saved dataset. Bad files give a reason. |
| 4 Calculations and dashboards | Done | Golden values match exactly, the bank profile is correct, and charts match their tables. |
| 5 Gemini pipeline | Done | Attack fixtures are rejected. Live reports passed in three languages with the fallback model. |
| 6 Valuation, comparison, reports | Done | Exports are generated and their contents checked in three languages. Data survives a reload. |
| 7 Checks and documentation | Done | `npm run verify` passed on 26 December 2026. |

## Test results
| Check | Result |
|---|---|
| Unit and integration | 153 of 153 passed |
| Browser (Chromium) | 54 of 54 passed with 6 workers, in 3.7 minutes |
| Routes | 20 routes × 3 languages × 2 themes × 2 widths, checked for accessibility, console errors and sideways scrolling |
| Client files | No key name and no source maps. No key was set, so a real key value could not be searched for. |
| Live Gemini | 4 of 4 passed on 26 December 2026. All three reports were written by `gemini-3.5-flash-lite`, because `gemini-3.8-flash` was overloaded. |

### Speed (local production build, throttled mobile Lighthouse)
| Measure | Budget | Landing page |
|---|---|---|
| Performance | 85 or more | English 96–98 in 3 runs, Telugu 83–90 in 3 runs (median 89), both speed-matched as explained below |
| Largest contentful paint | 2.5 s or less | 0.9 s |
| Layout shift | under 0.05 | 0 |
| Accessibility | 95 or more | 100 |
| Interaction delay | under 200 ms | 152 ms or less, measured by script at 4× CPU slowdown. Not real-user data. |

- **The score depends on the computer.** Earlier standard runs (4× CPU slowdown) gave English 92–97. Later the laptop was on battery and busy, its CPU measured less than half as fast, and standard runs gave 74–78. The scores in the table use a 1.8× slowdown, which matches the earlier CPU speed.
- One Telugu run of three was below the budget of 85.
- SEO was 91. The only finding was a canonical address that differs from the test port.
- Opening a company from the landing search took about 30 ms with a real graphics card, and once 1.7 s when the 3D scene was starting. Without a graphics card it took up to 2 s.

## Needs native review
All Hindi and Telugu text, above all the disclaimers and the financial terms in [the glossary](../messages/glossary.md).

## NOT TESTED
- A full report written by `gemini-3.8-flash`. The key can see the model, but it was overloaded.
- XBRL files from a real filing. Tag names were not confirmed against the official taxonomy.
- Real annual report PDFs. Only small generated ones were used.
- Firefox, Safari, physical phones and screen readers.

## Known limits
- Data stays in one browser. There is no account or sync.
- Rate limiting is per server instance and best effort.
- Scanned PDFs are not read.
- Old prices are not adjusted for splits or bonus issues.
- Exported PDFs were checked by their text, not by looking at the finished pages.
- Reading a PDF took up to 10 seconds in tests while several browsers shared the CPU, so its test waits up to 20 seconds.

## Next step
1. Import one real XBRL results file from a non-financial company and one from a bank, and compare every value with the filing.
2. Have the Hindi and Telugu text reviewed.
