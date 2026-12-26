# FundamentalIQ AI

A research workspace for reading the financial statements of Indian listed companies. It imports filings you download yourself, calculates ratios with tested code, and can ask Google Gemini to explain the results without letting it write a single number.

For education and research only. It is not investment advice.

## Start
Needs Node 22 or newer.
```bash
npm install
npm run dev        # http://localhost:3000
```
No key or account is needed. Open the workspace and choose a company marked **Fictional sample** to see every chart working.

### Optional: AI explanations
Copy `.env.example` to `.env.local` and add a key from [Google AI Studio](https://aistudio.google.com/).
```
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-3.8-flash
```
The key stays on the server. Without it, reports are written from fixed templates. If the main model is overloaded, `gemini-3.5-flash-lite` is used instead, and the report says so.

Before offering this to other people, read [Google's terms](https://aistudio.google.com/docs/terms). As we read them in December 2026:
- On the free tier, Google may use the content to improve its products, and people may review it.
- Serving users in the EEA, UK or Switzerland requires the paid tier.
- Users must be 18 or older.

## Using real companies
There is no free official source of complete statements for Indian companies, and NSE's terms prohibit automated collection. So the app never fetches from an exchange.

1. Find a company and open its filings page.
2. Download the XBRL results file, or the annual report PDF.
3. Import it, check the values and save.

CSV files, typed values and a dated share price also work. Files are read in your browser and are not uploaded.

## Commands
| Command | What it does |
|---|---|
| `npm run dev`, `build`, `start` | Development, production build, production server |
| `npm run typecheck`, `lint`, `test` | Types, lint, unit and integration tests |
| `npm run test:e2e` | Browser tests against a production build (run `npm run build` first; needs `npx playwright install chromium`) |
| `npm run test:gemini` | Live Gemini test in three languages. Uses your quota |
| `npm run verify` | Everything except the live Gemini test |

## How it works
```
file → worker → review → validation → IndexedDB → ratios → charts and tables
                                         └ structured facts → server → Gemini → verifier → report
```
- `lib/finance`: formulas, periods, units and rules for missing data
- `lib/data` and `workers`: CSV, XBRL and PDF readers
- `lib/ai`: evidence, prompt, verifier and pipeline
- `lib/db`, `lib/export`: browser storage and exports
- `app`, `components`: pages and interface

More detail: [plan](docs/PLAN.md), [decisions](docs/DECISIONS.md), [progress](docs/PROGRESS.md), [spec](docs/SPEC.md).

### How invented numbers are prevented
Gemini receives structured evidence and may refer to a value only by its ID, such as `{{fact:revenue.FY2025.consolidated}}`. The server rejects any sentence that contains a digit in any script, a number word, an unknown ID, or wording that sounds like advice. The app then inserts the calculated value. The AI can still misread a trend, so every sentence shows its evidence.

### Formulas
| Ratio | Formula |
|---|---|
| Operating margin | Operating profit ÷ revenue |
| EBIT | Profit before tax + finance cost − exceptional items |
| Total debt | Short-term + long-term borrowings; leases optional |
| Debt-to-equity | Total debt ÷ owners' equity |
| Interest coverage | EBIT ÷ finance cost |
| ROE | Net profit to owners ÷ average owners' equity |
| ROCE | EBIT ÷ average (total assets − current liabilities) |
| Free cash flow | Operating cash flow − capital expenditure |
| P/E | Share price ÷ diluted EPS for the last 12 months |
| EV/EBITDA | (Market value + debt + non-controlling interest − cash) ÷ EBITDA |

The Methodology page lists them all, with their conventions. A ratio that cannot be calculated says why. Debt ratios and free cash flow are not applied to banks and NBFCs.

## Not tested
- **`gemini-3.8-flash` reports.** The model was overloaded during testing. Live reports in all three languages passed with the fallback, `gemini-3.5-flash-lite`.
- **Real XBRL filings.** Only synthetic files were used, and the tag names were not confirmed against the official taxonomy. Check every value in your first import.
- **Real annual report PDFs.** Only small generated PDFs were used.
- **Hindi and Telugu wording.** Needs a native reviewer.
- **Browsers other than Chromium**, physical phones and screen readers.

## Limits
- Data lives in one browser. There is no account or sync. Use the backup in Settings.
- Rate limiting is held in memory per server instance, so it is best effort. Set a quota and budget in Google Cloud as well.
- Scanned PDFs are not read.
- Older prices are not adjusted for splits or bonus issues.

## Deploy to Vercel
```bash
npm run verify
npx vercel link
npx vercel env add GEMINI_API_KEY production   # optional
npx vercel env add GEMINI_MODEL production     # optional
npx vercel --prod
```
AI requests can take up to 180 seconds, which is the limit set in `app/api/research/route.ts`. Afterwards, open the site, run a sample report and check `/api/health`.
