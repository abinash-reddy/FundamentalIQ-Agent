import { parsePeriod, pricePeriod } from "@/lib/finance/period";
import { toUnits } from "@/lib/finance/scale";
import { FACT_METRICS, type Company, type Dataset, type Fact, type MetricKey, type Period } from "@/lib/finance/types";

/** Fictional figures in ₹ crore. The builder derives totals so every statement balances. */
export type Row = Partial<Record<MetricKey, number>>;
export type SampleSpec = {
  company: Company;
  years: Record<string, Row>;
  /** Quarterly shares of the year; the last quarter is the remainder, so quarters always sum to the year. */
  quarterYears: string[];
  weights: Partial<Record<MetricKey, [number, number, number]>>;
  quarterOverrides?: Record<string, Row>;
  missing: { metric: MetricKey; period: string; reason: string }[];
  prices: Record<string, number>;
  derive: (row: Row) => Row;
};

const round = (x: number) => Math.round(x * 100) / 100;
const PER_QUARTER: [number, number, number] = [0.235, 0.245, 0.255];
export const SAMPLE_DATE = "2026-12-01T00:00:00.000Z";

export function buildSample(spec: SampleSpec): Dataset {
  const facts: Fact[] = [];
  const push = (metric: MetricKey, period: Period, value: number | null, missingReason?: string) => {
    const unit = FACT_METRICS[metric].unit;
    facts.push({
      id: `${metric}.${period.label}.consolidated`,
      metric,
      value: value === null ? null : unit === "money" || unit === "count" ? toUnits(round(value), "crore") : round(value),
      ...(missingReason ? { missingReason } : {}),
      period, basis: "consolidated", audited: null, currency: "INR", reportedScale: "crore",
      source: { adapter: "sample", document: "Fictional sample data" },
      retrievedAt: SAMPLE_DATE,
    });
  };
  const missing = new Map(spec.missing.map((m) => [`${m.metric}|${m.period}`, m.reason]));
  const emit = (label: string, row: Row, only?: (k: MetricKey) => boolean) => {
    const base = parsePeriod(label)!;
    for (const [k, v] of Object.entries(row) as [MetricKey, number][]) {
      if (only && !only(k)) continue;
      const stmt = FACT_METRICS[k].statement;
      const instant = stmt === "balance" || k === "sharesOutstanding" || (stmt === "bank" && k !== "netInterestIncome" && k !== "provisions");
      const period: Period = instant ? { type: "instant", end: base.end, label } : base;
      const why = missing.get(`${k}|${label}`);
      push(k, period, why ? null : v, why);
    }
  };

  for (const [label, row] of Object.entries(spec.years)) emit(label, spec.derive(row));
  const flows = (k: MetricKey) =>
    (FACT_METRICS[k].statement === "income" && FACT_METRICS[k].unit === "money") || k === "netInterestIncome" || k === "provisions";
  for (const fy of spec.quarterYears) {
    const year = spec.years[fy];
    const left: Row = {};
    for (let q = 1; q <= 4; q++) {
      const label = `Q${q}${fy}`;
      const row: Row = { sharesOutstanding: year.sharesOutstanding };
      for (const [k, total] of Object.entries(year) as [MetricKey, number][]) {
        if (!flows(k)) continue;
        const forced = spec.quarterOverrides?.[label]?.[k];
        const v = q < 4 ? round(forced ?? total * (spec.weights[k] ?? PER_QUARTER)[q - 1]) : round(total - (left[k] ?? 0));
        row[k] = v;
        left[k] = (left[k] ?? 0) + v;
      }
      emit(label, spec.derive(row), (k) => flows(k) || k === "epsBasic" || k === "epsDiluted");
    }
  }
  for (const [date, price] of Object.entries(spec.prices)) push("sharePrice", pricePeriod(date), price);
  return { symbol: spec.company.symbol, company: spec.company, facts, updatedAt: SAMPLE_DATE };
}

/** Income statement and cash-flow identities for companies that are not banks. */
export function deriveGeneral(r: Row): Row {
  const n = (k: MetricKey) => r[k] ?? 0;
  const ebitda = n("revenue") - n("costOfRevenue") - n("operatingExpenses");
  const operatingProfit = ebitda - n("depreciation");
  const profitBeforeTax = operatingProfit + n("otherIncome") - n("financeCost") + n("exceptionalItems");
  const netProfit = profitBeforeTax - n("tax");
  const netProfitOwners = netProfit;
  const eps = netProfitOwners / n("sharesOutstanding");
  const out: Row = {
    ...r, grossProfit: n("revenue") - n("costOfRevenue"), ebitda, operatingProfit,
    ebit: profitBeforeTax + n("financeCost") - n("exceptionalItems"), profitBeforeTax, netProfit, netProfitOwners,
    epsBasic: eps, epsDiluted: eps * 0.995,
  };
  if (r.totalAssets !== undefined) out.totalLiabilities = n("totalAssets") - n("equityOwners") - n("nonControllingInterest");
  return out;
}

export function deriveBank(r: Row): Row {
  const n = (k: MetricKey) => r[k] ?? 0;
  const profitBeforeTax = n("netInterestIncome") + n("otherIncome") - n("operatingExpenses") - n("provisions");
  const netProfit = profitBeforeTax - n("tax");
  const eps = netProfit / n("sharesOutstanding");
  const out: Row = { ...r, profitBeforeTax, netProfit, netProfitOwners: netProfit, epsBasic: eps, epsDiluted: eps * 0.996 };
  if (r.totalAssets !== undefined) out.totalLiabilities = n("totalAssets") - n("equityOwners") - n("nonControllingInterest");
  return out;
}
