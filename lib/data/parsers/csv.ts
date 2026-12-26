import Papa from "papaparse";
import { parsePeriod } from "@/lib/finance/period";
import type { MetricKey, Scale } from "@/lib/finance/types";
import { ImportError, type Candidate, type ParseResult } from "../candidates";
import { matchLabel, parseNumber } from "./labels";

export const MAX_ROWS = 2000;
const MAX_COLUMNS = 60;

export function parseCsv(text: string, opts: { scale: Scale; fyEndMonth: number }): ParseResult {
  const out = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { skipEmptyLines: "greedy", preview: MAX_ROWS + 2 });
  const rows = out.data;
  if (rows.length < 2) throw new ImportError("file_empty");
  if (rows.length > MAX_ROWS + 1) throw new ImportError("too_many_rows", { max: MAX_ROWS });
  if (out.errors.some((e) => e.type === "Quotes")) throw new ImportError("csv_invalid", { line: (out.errors.find((e) => e.type === "Quotes")?.row ?? 0) + 1 });

  const header = rows[0].slice(0, MAX_COLUMNS);
  const columns = header.map((h, i) => ({ i, raw: h.trim(), label: i === 0 ? null : (parsePeriod(h, opts.fyEndMonth)?.label ?? (/^\d{4}-\d{2}-\d{2}$/.test(h.trim()) ? `D${h.trim()}` : null)) }));
  if (!columns.some((c) => c.label)) throw new ImportError("csv_no_periods", { found: header.slice(1, 5).join(", ").slice(0, 80) || "—" });

  const candidates: Candidate[] = [];
  const unknown: string[] = [];
  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    const rowLabel = (r[0] ?? "").trim().slice(0, 120);
    if (!rowLabel) return;
    const metric = matchLabel(rowLabel);
    if (!metric) unknown.push(rowLabel);
    for (const c of columns.slice(1)) {
      const cell = r[c.i];
      if (cell === undefined || (!c.raw && !cell.trim())) continue;
      const value = parseNumber(cell);
      candidates.push({
        key: `${line}:${c.i}`, metric, rowLabel: value === undefined ? `${rowLabel}: ${cell.trim().slice(0, 30)}` : rowLabel, period: c.label, value: value ?? null, scale: opts.scale, line,
        locator: `line ${line}, column ${c.raw}`.slice(0, 200),
        ...(value === undefined ? { error: "not_a_number" as const } : !c.label ? { error: "unknown_period" as const } : !metric ? { error: "unknown_metric" as const } : {}),
        confirmed: true,
      });
    }
  });
  if (!candidates.length) throw new ImportError("file_empty");
  return { adapter: "csv", candidates, unknown: [...new Set(unknown)], warnings: [], detected: {} };
}

export const TEMPLATES: Record<"annual" | "quarterly" | "bank", { periods: string[]; metrics: MetricKey[] }> = {
  annual: {
    periods: ["FY2026", "FY2025", "FY2024", "FY2023", "FY2022"],
    metrics: ["revenue", "otherIncome", "costOfRevenue", "operatingExpenses", "ebitda", "depreciation", "operatingProfit", "financeCost", "exceptionalItems", "profitBeforeTax", "tax", "netProfit", "netProfitOwners", "epsBasic", "epsDiluted", "totalAssets", "currentAssets", "currentLiabilities", "totalLiabilities", "equityOwners", "nonControllingInterest", "shortTermDebt", "longTermDebt", "leaseLiabilities", "cash", "currentInvestments", "operatingCashFlow", "investingCashFlow", "financingCashFlow", "capex", "sharesOutstanding"],
  },
  quarterly: {
    periods: ["Q4FY2026", "Q3FY2026", "Q2FY2026", "Q1FY2026", "Q4FY2025", "Q3FY2025", "Q2FY2025", "Q1FY2025"],
    metrics: ["revenue", "otherIncome", "depreciation", "financeCost", "exceptionalItems", "profitBeforeTax", "tax", "netProfit", "netProfitOwners", "epsBasic", "epsDiluted"],
  },
  bank: {
    periods: ["FY2026", "FY2025", "FY2024", "FY2023", "FY2022"],
    metrics: ["revenue", "netInterestIncome", "otherIncome", "operatingExpenses", "provisions", "profitBeforeTax", "tax", "netProfit", "netProfitOwners", "epsBasic", "epsDiluted", "totalAssets", "totalLiabilities", "equityOwners", "nonControllingInterest", "deposits", "advances", "grossNpa", "netNpa", "capitalAdequacy", "casa", "sharesOutstanding"],
  },
};
export const templateCsv = (kind: keyof typeof TEMPLATES) => {
  const t = TEMPLATES[kind];
  return [["metric", ...t.periods].join(","), ...t.metrics.map((m) => [m, ...t.periods.map(() => "")].join(","))].join("\r\n") + "\r\n";
};
