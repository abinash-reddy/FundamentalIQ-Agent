# Decisions

Differences from the spec, and choices it left open.

| # | Decision | Why |
|---|---|---|
| 1 | The phases ran without a stop after Phase 0. | The owner wrote "continue with all the phases". |
| 2 | The project has its own git repository. | The parent home folder is an unrelated repository. |
| 3 | No unofficial market-data provider is included, and `ENABLE_UNOFFICIAL_MARKET_DATA` has no effect. | Rule R5: no free source we reviewed permits automated use. Prices are typed with a date. |
| 4 | Company ISINs are blank unless confirmed from a public document. | Rule R1. RELIANCE, TCS, ITC and TMPV are blank. |
| 5 | Tata Motors appears as TMPV and TMCV. The old symbol finds both. | The company split in 2025. |
| 6 | Pages are rendered per request; Next.js Cache Components are off. | The security policy uses a fresh nonce for each request. |
| 7 | Small interface choices are in localStorage, not IndexedDB. | They must apply before IndexedDB opens. |
| 8 | Words in the 3D scene are drawn to a canvas texture instead of Drei `Text`. | No font download, and correct shaping for Hindi and Telugu. |
| 9 | One 3D canvas is used. The closing section uses SVG. | One canvas is the limit set in section 5. |
| 10 | On phones the still picture stays until the first touch or scroll. | Loading time and battery. |
| 11 | EBIT is profit before tax plus finance cost, less exceptional items. The reported figure is used when these are missing. If exceptional items were not reported, a warning says so. | Keeps one-off items out of ROCE and interest coverage. |
| 12 | Enterprise value needs non-controlling interest to be present, even if zero. | A partial value would look complete. |
| 13 | XBRL "pure" percentages are multiplied by 100, with a warning to check them. | XBRL defines them as fractions, but some filers may not follow that. |
| 14 | A share price is out of date after 30 days, and figures after 18 months. Samples are exempt. | Sample dates are fixed. |
| 15 | Green and red changes appear only where higher is generally better. Debt, bad loans, spending and multiples stay neutral. | Red for falling debt would mislead. |
| 16 | Zod runs without its compiler. | It uses `new Function`, which the security policy blocks. |
| 17 | TypeScript stays on version 5. | The Next.js lint rules do not support version 7. |
| 18 | `cn` is imported from the `cn` package. | The current shadcn/ui generator installs it; it is published from the shadcn-ui organisation. |
| 19 | The Gemini SDK call uses `generateContent` with `responseJsonSchema`. | It is in the installed type definitions. Google's newer documentation also describes an Interactions API. |
| 20 | If the main Gemini model is overloaded, slow or out of quota, the request moves to `gemini-3.5-flash-lite`. The report names the model that wrote it. | On 26 December 2026 `gemini-3.8-flash` returned 503 (high demand) even for tiny requests. |
| 21 | Length limits are left out of the schema sent to Gemini, and "fact:" or braces around a cited ID are removed before checking. | Gemini refuses nested limits, and models often add the prefix. Limits are still checked here, and unknown IDs are still rejected. |
