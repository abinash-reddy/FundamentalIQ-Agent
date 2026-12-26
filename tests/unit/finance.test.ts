import { describe, expect, it } from "vitest";
import { SAMPLES } from "@/data/samples";
import { createComputer, revenueConsistency, ttmPlan, FactIndex } from "@/lib/finance/compute";
import * as F from "@/lib/finance/formulas";
import { parsePeriod, periodFromDates, priorQuarter } from "@/lib/finance/period";
import { toUnits } from "@/lib/finance/scale";
import type { CalcKey } from "@/lib/finance/types";
import { mergeFacts, validateDataset } from "@/lib/finance/validate";
import { golden, goldenYears, makeDataset } from "../fixtures/dataset";

const now = new Date("2025-04-05T00:00:00Z");
const CR = 1e7;
const with25 = (o: object) => makeDataset({ ...goldenYears, FY2025: { ...goldenYears.FY2025, ...o } }, { price: ["2025-03-31", 180] });

describe("golden company", () => {
  const c = createComputer(golden(), "consolidated", { now });
  const want: [CalcKey, number][] = [
    ["revenue_growth", 20], ["operating_margin", 15], ["net_margin", 9.375], ["debt_to_equity", 0.5], ["interest_coverage", 6],
    ["roe", 15], ["roce", (180 / 1100) * 100], ["free_cash_flow", 110 * CR], ["eps", 11.25], ["pe", 16], ["market_cap", 1800 * CR],
    ["pb", 2.25], ["enterprise_value", 2120 * CR], ["ev_ebitda", 2120 / 240],
  ];
  it.each(want)("%s", (key, value) => {
    const r = c.calc(key, "FY2025");
    expect(r.status).toBe("ok");
    expect(r.value).toBeCloseTo(value, 9);
    expect(r.inputs.length).toBeGreaterThan(0);
  });
  it("matches the printed roundings", () => {
    expect(c.calc("roce", "FY2025").value!.toFixed(4)).toBe("16.3636");
    expect(c.calc("ev_ebitda", "FY2025").value!.toFixed(4)).toBe("8.8333");
  });
  it("gives the same multiples for the current view", () => {
    expect(c.calc("pe", "CURRENT").value).toBeCloseTo(16, 9);
    expect(c.calc("pe", "CURRENT").warnings).toContain("latest_year_used");
    expect(c.calc("ev_ebitda", "CURRENT").value).toBeCloseTo(2120 / 240, 9);
  });
  it("applies a what-if price", () => {
    expect(createComputer(golden(), "consolidated", { price: 90 }).calc("pe", "CURRENT").value).toBeCloseTo(8, 9);
  });
});

describe("meaningless and missing inputs", () => {
  const calc = (o: object, k: CalcKey) => createComputer(with25(o), "consolidated", { now }).calc(k, "FY2025");
  it("names what is missing", () => {
    const r = calc({ longTermDebt: null }, "enterprise_value");
    expect(r).toMatchObject({ status: "unavailable", value: null, missing: ["longTermDebt"] });
    expect(calc({ nonControllingInterest: null }, "enterprise_value").status).toBe("unavailable");
  });
  it("handles zero finance cost without infinity", () => expect(calc({ financeCost: 0 }, "interest_coverage")).toMatchObject({ status: "not_meaningful", reason: "no_interest", value: null }));
  it("keeps negative coverage visible with a warning", () => {
    const r = calc({ ebit: -60 }, "interest_coverage");
    expect(r.value).toBe(-2);
    expect(r.warnings).toContain("negative_ebit");
  });
  it("rejects negative equity, earnings and EBITDA", () => {
    expect(calc({ equityOwners: -10 }, "debt_to_equity").reason).toBe("equity_not_positive");
    expect(calc({ equityOwners: -10 }, "pb").status).toBe("not_meaningful");
    expect(calc({ netProfitOwners: -5 }, "pe").reason).toBe("eps_not_positive");
    expect(calc({ ebitda: -5 }, "ev_ebitda").reason).toBe("ebitda_not_positive");
    expect(calc({ revenue: 0 }, "net_margin").status).toBe("not_meaningful");
  });
  it("labels closing balances when there is no opening one", () => {
    const r = createComputer(makeDataset({ FY2025: goldenYears.FY2025 }), "consolidated").calc("roe", "FY2025");
    expect(r.value).toBeCloseTo((112.5 / 800) * 100, 9);
    expect(r.warnings).toContain("closing_balance");
  });
  it("treats capex signs alike", () => {
    expect(calc({ capex: -90 }, "free_cash_flow").value).toBe(110 * CR);
    expect(F.freeCashFlow(200, 90)).toBe(F.freeCashFlow(200, -90));
  });
  it("has no growth from a non-positive base", () => expect(F.growthPct(10, 0)).toBeNull());
  it("never mixes bases", () => expect(createComputer(golden(), "standalone").calc("net_margin", "FY2025").status).toBe("unavailable"));
  it("marks an old price as stale", () => expect(createComputer(golden(), "consolidated", { now: new Date("2026-01-01") }).calc("pe", "CURRENT")).toMatchObject({ status: "stale", value: 16 }));
  it("derives EBIT from profit before tax and strips exceptional items", () => {
    const r = calc({ profitBeforeTax: 170, exceptionalItems: 20 }, "ebit");
    expect(r.value).toBe(180 * CR);
    expect(r.warnings).toContain("exceptional_items");
  });
});

describe("periods", () => {
  it("uses the Indian financial year", () => expect(parsePeriod("FY2025")).toMatchObject({ start: "2024-04-01", end: "2025-03-31" }));
  it("handles quarters and other year ends", () => {
    expect(parsePeriod("Q4FY2025")).toMatchObject({ start: "2025-01-01", end: "2025-03-31" });
    expect(parsePeriod("Q1FY2025")).toMatchObject({ start: "2024-04-01", end: "2024-06-30" });
    expect(parsePeriod("FY2025", 12)).toMatchObject({ start: "2025-01-01", end: "2025-12-31" });
    expect(parsePeriod("Q3FY25")).toBeNull();
  });
  it("recognises date ranges", () => {
    expect(periodFromDates("2025-04-01", "2025-06-30")?.label).toBe("Q1FY2026");
    expect(periodFromDates("2024-04-01", "2025-03-31")?.label).toBe("FY2025");
    expect(periodFromDates("2024-04-01", "2024-12-31")).toBeNull();
    expect(periodFromDates(undefined, "2024-09-30")?.label).toBe("Q2FY2025");
  });
  it("steps back across a year", () => expect(priorQuarter("Q1FY2026")).toBe("Q4FY2025"));
});

describe("trailing twelve months", () => {
  it("adds four quarters", () => {
    const q = { revenue: 10, epsDiluted: 1 };
    const ds = makeDataset({ FY2025: { revenue: 30 }, Q3FY2025: q, Q4FY2025: q, Q1FY2026: q, Q2FY2026: q });
    const c = createComputer(ds, "consolidated");
    expect(c.ttmPeriod?.end).toBe("2025-09-30");
    expect(c.calc("eps", "TTM").value).toBe(4);
  });
  it("uses full year plus half less previous half", () => {
    const ds = makeDataset({ FY2025: { netProfit: 100, revenue: 1000 }, H1FY2025: { netProfit: 40, revenue: 450 }, H1FY2026: { netProfit: 60, revenue: 550 } });
    expect(createComputer(ds, "consolidated").calc("net_margin", "TTM").value).toBeCloseTo((120 / 1100) * 100, 9);
  });
  it("needs every part", () => expect(ttmPlan(new FactIndex(makeDataset({ FY2025: { revenue: 1 }, Q1FY2026: { revenue: 1 } }), "consolidated"))).toBeNull());
});

describe("bank profile", () => {
  const ds = SAMPLES.find((s) => s.company.profile === "bank")!;
  const c = createComputer(ds, "consolidated");
  it.each(["debt_to_equity", "interest_coverage", "roce", "free_cash_flow", "ev_ebitda"] as CalcKey[])("%s is not applicable", (k) => expect(c.calc(k, "FY2026").status).toBe("not_applicable"));
  it("still shows ROE and P/B", () => {
    expect(c.calc("roe", "FY2026").status).toBe("ok");
    expect(c.calc("pb", "CURRENT").status).toBe("ok");
  });
});

describe("samples", () => {
  it.each(SAMPLES.map((s) => [s.symbol, s] as const))("%s is consistent and complete", (_, s) => {
    const issues = validateDataset(s);
    expect(issues.filter((i) => i.level !== "pass")).toEqual([]);
    const ix = new FactIndex(s, "consolidated");
    expect(ix.periods("annual")).toHaveLength(5);
    expect(ix.periods("quarter")).toHaveLength(8);
    expect(s.facts.some((f) => f.value === null && f.missingReason)).toBe(true);
    expect(s.facts.some((f) => f.metric === "netProfit" && (f.value as number) < 0)).toBe(true);
    expect(s.symbol).toMatch(/^DEMO-/);
  });
  it("Q4 shares the year-end balance sheet", () => expect(createComputer(SAMPLES[0], "consolidated").calc("debt_to_equity", "Q4FY2026").status).toBe("ok"));
  it("Q1 has no balance sheet", () => expect(createComputer(SAMPLES[0], "consolidated").calc("debt_to_equity", "Q1FY2026").status).toBe("unavailable"));
  it("measures consistency", () => expect(revenueConsistency(createComputer(SAMPLES[0], "consolidated"), ["FY2023", "FY2024", "FY2025", "FY2026"])).toMatchObject({ grew: 4, comparisons: 4 }));
});

describe("validation", () => {
  it("converts lakh and crore exactly", () => {
    expect(toUnits(1.1, "crore")).toBe(11_000_000);
    expect(toUnits(2, "lakh")).toBe(200_000);
    expect(toUnits(100, "lakh")).toBe(toUnits(1, "crore"));
  });
  it("flags an unbalanced sheet", () => expect(validateDataset(makeDataset({ FY2025: { revenue: 1, totalAssets: 100, totalLiabilities: 50, equityOwners: 30 } })).some((i) => i.code === "balance_mismatch")).toBe(true));
  it("blocks a hundredfold unit slip", () => expect(validateDataset(makeDataset({ FY2024: { revenue: 1000 }, FY2025: { revenue: 110000 } })).find((i) => i.code === "scale_jump")).toMatchObject({ level: "block" }));
  it("blocks mixed currency", () => {
    const d = golden();
    d.facts[0] = { ...d.facts[0], currency: "USD" };
    expect(validateDataset(d).some((i) => i.code === "mixed_currency" && i.level === "block")).toBe(true);
  });
  it("blocks conflicting duplicates and warns on share-count changes", () => {
    const d = golden();
    d.facts.push({ ...d.facts[0], value: 5 });
    expect(validateDataset(d).some((i) => i.code === "duplicate")).toBe(true);
    expect(validateDataset(makeDataset({ FY2024: { sharesOutstanding: 10 }, FY2025: { sharesOutstanding: 20 } })).some((i) => i.code === "per_share_history")).toBe(true);
  });
  it("keeps the older source when figures are restated", () => {
    const old = golden().facts;
    const m = mergeFacts(old, [{ ...old[0], value: 7, source: { adapter: "csv", document: "new.csv" } }]);
    expect(m.restated).toBe(1);
    expect(m.facts[0]).toMatchObject({ value: 7, source: { document: "new.csv", locator: expect.stringContaining("fixture") } });
  });
});
