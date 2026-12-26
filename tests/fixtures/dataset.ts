import { parsePeriod, pricePeriod } from "@/lib/finance/period";
import { toUnits } from "@/lib/finance/scale";
import { FACT_METRICS, isInstant, type Basis, type Dataset, type Fact, type MetricKey, type Profile } from "@/lib/finance/types";

export function makeDataset(years: Record<string, Partial<Record<MetricKey, number | null>>>, opts: { profile?: Profile; price?: [string, number]; basis?: Basis; sample?: boolean } = {}): Dataset {
  const basis = opts.basis ?? "consolidated";
  const mk = (metric: MetricKey, value: number | null, period: Fact["period"]): Fact => ({
    id: `${metric}.${period.label}.${basis}`, metric, value, period, basis, audited: true, currency: "INR", reportedScale: "crore",
    source: { adapter: "test", document: "fixture" }, retrievedAt: "2026-01-01T00:00:00Z",
  });
  const facts = Object.entries(years).flatMap(([l, row]) => {
    const p = parsePeriod(l)!;
    return (Object.entries(row) as [MetricKey, number | null][]).map(([k, v]) => {
      const u = FACT_METRICS[k].unit;
      return mk(k, v === null ? null : u === "money" || u === "count" ? toUnits(v, "crore") : v, isInstant(k) ? { type: "instant", end: p.end, label: l } : p);
    });
  });
  if (opts.price) facts.push(mk("sharePrice", opts.price[1], pricePeriod(opts.price[0])));
  return {
    symbol: "TEST", updatedAt: "2026-01-01T00:00:00Z", facts,
    company: { symbol: "TEST", name: "Test Works", exchange: "TEST", isin: null, sector: "Test", profile: opts.profile ?? "general", isSample: opts.sample ?? false, currency: "INR" },
  };
}
/** The fictional manufacturer from section 10 of the specification. */
export const goldenYears = {
  FY2024: { revenue: 1000, totalAssets: 1400, currentLiabilities: 400, equityOwners: 700 },
  FY2025: {
    revenue: 1200, ebitda: 240, depreciation: 60, operatingProfit: 180, ebit: 180, financeCost: 30, netProfit: 112.5, netProfitOwners: 112.5,
    totalAssets: 1600, currentLiabilities: 400, equityOwners: 800, shortTermDebt: 100, longTermDebt: 300, cash: 80, nonControllingInterest: 0,
    otherIncome: 0, exceptionalItems: 0, operatingCashFlow: 200, capex: 90, sharesOutstanding: 10,
  },
};
export const golden = () => makeDataset(goldenYears, { price: ["2025-03-31", 180] });
