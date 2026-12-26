import * as F from "./formulas";
import { parsePeriod, periodDays, previousLabel, priorQuarter } from "./period";
import {
  CALC_KEYS, isInstant,
  type Basis, type CalcKey, type CalcResult, type CalcStatus, type Dataset, type Fact, type MetricKey,
  type Period, type ReasonCode, type WarningCode,
} from "./types";

export type ComputeOptions = { includeLeases?: boolean; /** What-if price; replaces the stored price. */ price?: number; now?: Date };

type Got = { value: number; ids: string[]; warnings: WarningCode[] };
type Miss = { value: null; missing: MetricKey[]; reason: ReasonCode };
type Input = Got | Miss;
const got = (value: number, ids: string[], warnings: WarningCode[] = []): Got => ({ value, ids, warnings });
const miss = (missing: MetricKey[], reason: ReasonCode = "missing_input"): Miss => ({ value: null, missing, reason });
const isGot = (i: Input): i is Got => i.value !== null;

const NOT_FOR_BANKS = new Set<CalcKey>([
  "debt_to_equity", "interest_coverage", "roce", "free_cash_flow", "ev_ebitda", "enterprise_value", "capital_employed",
  "total_debt", "operating_margin", "operating_profit", "ebitda", "ebit", "cash_conversion",
]);
const INSURANCE_SUPPORTED = new Set<CalcKey>(["revenue_growth", "profit_growth", "net_margin", "roe", "eps", "pe", "pb", "market_cap"]);
const FULL_YEAR_ONLY = new Set<CalcKey>(["roe", "roce", "pe", "ev_ebitda"]);
export const VALUATION_KEYS: CalcKey[] = ["market_cap", "enterprise_value", "pe", "pb", "ev_ebitda"];
const STALE_PRICE_DAYS = 30;

export class FactIndex {
  private byKey = new Map<string, Fact>();
  private instants = new Map<string, Fact>();
  readonly facts: Fact[];
  constructor(readonly dataset: Dataset, readonly basis: Basis) {
    this.facts = dataset.facts.filter((f) => f.basis === basis);
    for (const f of this.facts) {
      this.byKey.set(`${f.metric}|${f.period.label}`, f);
      if (isInstant(f.metric) && f.value !== null) this.instants.set(`${f.metric}|${f.period.end}`, f);
    }
  }
  /** Balance-sheet items are matched by closing date, so Q4 and the full year share one balance sheet. */
  fact(metric: MetricKey, period: Period): Fact | undefined {
    const direct = this.byKey.get(`${metric}|${period.label}`);
    if (direct?.value != null || !isInstant(metric)) return direct;
    return this.instants.get(`${metric}|${period.end}`) ?? direct;
  }
  latest(metric: MetricKey): Fact | undefined {
    return this.facts
      .filter((f) => f.metric === metric && f.value !== null)
      .sort((a, b) => b.period.end.localeCompare(a.period.end))[0];
  }
  periods(type: "annual" | "quarter"): Period[] {
    const seen = new Map<string, Period>();
    for (const f of this.facts) if (f.period.type === type) seen.set(f.period.label, f.period);
    return [...seen.values()].sort((a, b) => a.end.localeCompare(b.end));
  }
  find(label: string): Period | undefined {
    return this.facts.find((f) => f.period.label === label)?.period;
  }
}

/** Last four quarters, or full year + current half − previous half. Every part must be present. */
export function ttmPlan(ix: FactIndex): { labels: string[]; subtract: string[]; end: string } | null {
  const annual = ix.periods("annual").at(-1);
  const lastQ = ix.periods("quarter").at(-1);
  if (lastQ && (!annual || lastQ.end >= annual.end)) {
    const labels: string[] = [lastQ.label];
    while (labels.length < 4) {
      const p = priorQuarter(labels[0]);
      if (!p || !ix.find(p)) break;
      labels.unshift(p);
    }
    if (labels.length === 4) return { labels, subtract: [], end: lastQ.end };
  }
  if (!annual) return null;
  const year = Number(annual.label.slice(2));
  const half = ix.find(`H1FY${year + 1}`);
  if (half && ix.find(`H1FY${year}`)) return { labels: [annual.label, half.label], subtract: [`H1FY${year}`], end: half.end };
  return null;
}

export type Computer = ReturnType<typeof createComputer>;

export function createComputer(dataset: Dataset, basis: Basis, options: ComputeOptions = {}) {
  const ix = new FactIndex(dataset, basis);
  const { profile, currency } = dataset.company;
  const now = options.now ?? new Date();
  const plan = ttmPlan(ix);
  const ttmPeriod: Period | null = plan ? { type: "ttm", end: plan.end, label: "TTM" } : null;

  const byLabel = (label: string): Period | null =>
    label === "TTM" ? ttmPeriod : (ix.find(label) ?? null);

  const raw = (m: MetricKey, p: Period): Input => {
    if (p.type === "ttm" && !isInstant(m)) return ttm(m);
    const f = ix.fact(m, p);
    return f && f.value !== null ? got(f.value, [f.id]) : miss([m]);
  };

  const ttm = (m: MetricKey): Input => {
    if (!plan) return miss([m], "needs_full_year");
    let sum = 0;
    const ids: string[] = [];
    for (const [labels, sign] of [[plan.labels, 1], [plan.subtract, -1]] as const)
      for (const l of labels) {
        const period = ix.find(l);
        const f = period && ix.fact(m, period);
        if (!f || f.value === null) return miss([m]);
        sum += sign * f.value;
        ids.push(f.id);
      }
    return got(sum, ids, m === "epsBasic" || m === "epsDiluted" ? ["ttm_used", "summed_eps"] : ["ttm_used"]);
  };

  /** Combines inputs; any missing part makes the whole unavailable. */
  const combine = (parts: Input[], fn: (...v: number[]) => number, extra: WarningCode[] = []): Input => {
    const missing = parts.filter((p): p is Miss => !isGot(p));
    if (missing.length) return miss([...new Set(missing.flatMap((m) => m.missing))], missing[0].reason);
    const ok = parts as Got[];
    return got(fn(...ok.map((p) => p.value)), [...new Set(ok.flatMap((p) => p.ids))], [...new Set([...ok.flatMap((p) => p.warnings), ...extra])]);
  };

  const ebit = (p: Period): Input => {
    const pbt = raw("profitBeforeTax", p);
    const fin = raw("financeCost", p);
    if (isGot(pbt) && isGot(fin)) {
      const exc = raw("exceptionalItems", p);
      const w: WarningCode[] = ["includes_other_income"];
      if (!isGot(exc)) return combine([pbt, fin], (a, b) => F.ebitFromPbt(a, b, 0), [...w, "exceptional_unknown"]);
      if (exc.value !== 0) w.push("exceptional_items");
      return combine([pbt, fin, exc], F.ebitFromPbt, w);
    }
    const reported = raw("ebit", p);
    if (isGot(reported)) return reported;
    return miss([...(isGot(pbt) ? [] : ["profitBeforeTax" as const]), ...(isGot(fin) ? [] : ["financeCost" as const])]);
  };
  const operatingProfit = (p: Period): Input => {
    const reported = raw("operatingProfit", p);
    if (isGot(reported)) return reported;
    const fromEbitda = combine([raw("ebitda", p), raw("depreciation", p)], (e, d) => e - d, ["derived"]);
    if (isGot(fromEbitda)) return fromEbitda;
    return combine([ebit(p), raw("otherIncome", p)], (e, o) => e - o, ["derived"]);
  };
  const ebitda = (p: Period): Input => {
    const reported = raw("ebitda", p);
    return isGot(reported) ? reported : combine([operatingProfit(p), raw("depreciation", p)], (o, d) => o + d, ["derived"]);
  };
  const debt = (p: Period): Input =>
    options.includeLeases
      ? combine([raw("shortTermDebt", p), raw("longTermDebt", p), raw("leaseLiabilities", p)], F.totalDebt)
      : combine([raw("shortTermDebt", p), raw("longTermDebt", p)], (s, l) => F.totalDebt(s, l), ["leases_excluded"]);
  const owners = (p: Period): Input => {
    const o = raw("netProfitOwners", p);
    if (isGot(o)) return o;
    // Standalone accounts have no minority share, so net profit belongs entirely to the owners.
    return basis === "standalone" ? raw("netProfit", p) : o;
  };
  const eps = (p: Period): Input => {
    const d = raw("epsDiluted", p);
    if (isGot(d)) return d;
    const b = raw("epsBasic", p);
    if (isGot(b)) return got(b.value, b.ids, [...b.warnings, "basic_eps_used"]);
    const calc = combine([owners(p), raw("sharesOutstanding", p)], (n, s) => (s > 0 ? n / s : Number.NaN), ["derived"]);
    return isGot(calc) && Number.isFinite(calc.value) ? calc : miss(["epsDiluted"]);
  };
  const capital = (p: Period) => combine([raw("totalAssets", p), raw("currentLiabilities", p)], F.capitalEmployed);
  /** The balance one year before this period's closing date. */
  const opening = (p: Period): Period | null => {
    if (p.type === "ttm") {
      const y = Number(p.end.slice(0, 4)) - 1;
      const end = [...ix.facts].find((f) => f.period.type !== "ttm" && f.period.end.startsWith(`${y}${p.end.slice(4, 7)}`))?.period;
      return end ?? null;
    }
    const l = previousLabel(p.label);
    return l ? (byLabel(l) ?? parsePeriod(l, Number(p.end.slice(5, 7)))) : null;
  };
  const averaged = (get: (p: Period) => Input, p: Period): Input => {
    const closing = get(p);
    if (!isGot(closing)) return closing;
    const o = opening(p);
    const open = o ? get(o) : miss([]);
    if (!isGot(open)) return got(closing.value, closing.ids, [...closing.warnings, "closing_balance"]);
    return got(F.average(closing.value, open.value), [...closing.ids, ...open.ids], [...closing.warnings, ...open.warnings]);
  };

  /** Prices: a valuation uses the price given, or the latest one for the current view, or the closing one for history. */
  const priceAt = (p: Period | null): Input & { stale?: boolean } => {
    if (options.price !== undefined && !p) return got(options.price, ["input.price"]);
    if (!p) {
      const f = ix.latest("sharePrice");
      if (!f || f.value === null) return miss(["sharePrice"], "no_price");
      const age = (now.getTime() - Date.parse(f.period.end)) / 86_400_000;
      return { ...got(f.value, [f.id]), stale: !dataset.company.isSample && age > STALE_PRICE_DAYS };
    }
    const end = Date.parse(p.end);
    const f = ix.facts
      .filter((x) => x.metric === "sharePrice" && x.value !== null)
      .map((x) => ({ x, d: (end - Date.parse(x.period.end)) / 86_400_000 }))
      .filter(({ d }) => d >= 0 && d <= 10)
      .sort((a, b) => a.d - b.d)[0]?.x;
    return f ? got(f.value as number, [f.id]) : miss(["sharePrice"], "no_price");
  };

  const result = (key: CalcKey, p: string, status: CalcStatus, value: number | null, extra: Partial<CalcResult> = {}): CalcResult => ({
    id: `${key}.${p}`, key, value, status, inputs: [], warnings: [], period: p, basis, currency, ...extra,
  });
  const finish = (key: CalcKey, label: string, inp: Input, reasonIfNull?: ReasonCode, transform?: (v: number) => number | null): CalcResult => {
    if (!isGot(inp)) return result(key, label, "unavailable", null, { reason: inp.reason, missing: inp.missing });
    const v = transform ? transform(inp.value) : inp.value;
    const common = { inputs: inp.ids, warnings: inp.warnings };
    return v === null || !Number.isFinite(v)
      ? result(key, label, "not_meaningful", null, { ...common, reason: reasonIfNull })
      : result(key, label, "ok", v, common);
  };
  /** Divides two inputs, reporting `reason` when the formula says the ratio has no meaning. */
  const ratio = (key: CalcKey, label: string, a: Input, b: Input, fn: (x: number, y: number) => number | null, reason: ReasonCode) => {
    const both = combine([a, b], () => 0);
    if (!isGot(both) || !isGot(a) || !isGot(b)) return finish(key, label, both);
    return finish(key, label, both, reason, () => fn(a.value, b.value));
  };

  const gate = (key: CalcKey, label: string): CalcResult | null => {
    if ((profile === "bank" || profile === "nbfc") && NOT_FOR_BANKS.has(key)) return result(key, label, "not_applicable", null, { reason: "profile_bank" });
    if (profile === "insurance" && !INSURANCE_SUPPORTED.has(key)) return result(key, label, "not_applicable", null, { reason: "profile_insurance" });
    return null;
  };

  const growth = (key: CalcKey, m: MetricKey, p: Period): CalcResult => {
    if (p.type === "ttm") return result(key, p.label, "unavailable", null, { reason: "no_previous_period" });
    const l = previousLabel(p.label);
    const prev = l ? byLabel(l) : null;
    if (!prev) return result(key, p.label, "unavailable", null, { reason: "no_previous_period", missing: [m] });
    if (Math.abs(periodDays(prev) - periodDays(p)) > 5) return result(key, p.label, "not_meaningful", null, { reason: "no_previous_period", warnings: ["period_length"] });
    return ratio(key, p.label, raw(m, p), raw(m, prev), F.growthPct, "previous_not_positive");
  };

  function calc(key: CalcKey, label: string): CalcResult {
    const blocked = gate(key, label);
    if (blocked) return blocked;
    if (VALUATION_KEYS.includes(key)) return valuation(key, label);
    const p = byLabel(label);
    if (!p) return result(key, label, "unavailable", null, { reason: "missing_input" });
    if (FULL_YEAR_ONLY.has(key) && (p.type === "quarter" || p.type === "half"))
      return result(key, label, "unavailable", null, { reason: "needs_full_year" });
    switch (key) {
      case "revenue_growth": return growth(key, "revenue", p);
      case "profit_growth": return growth(key, "netProfit", p);
      case "operating_margin": return ratio(key, label, operatingProfit(p), raw("revenue", p), F.marginPct, "zero_revenue");
      case "net_margin": {
        const r = ratio(key, label, raw("netProfit", p), raw("revenue", p), F.marginPct, "zero_revenue");
        const exc = raw("exceptionalItems", p), np = raw("netProfit", p);
        if (isGot(exc) && isGot(np) && Math.abs(exc.value) > Math.abs(np.value) * 0.1) r.warnings = [...r.warnings, "exceptional_items"];
        return r;
      }
      case "ebitda": return finish(key, label, ebitda(p));
      case "operating_profit": return finish(key, label, operatingProfit(p));
      case "ebit": return finish(key, label, ebit(p));
      case "total_debt": return finish(key, label, debt(p));
      case "debt_to_equity": return ratio(key, label, debt(p), raw("equityOwners", p), F.debtToEquity, "equity_not_positive");
      case "interest_coverage": {
        const e = ebit(p);
        const r = ratio(key, label, e, raw("financeCost", p), F.interestCoverage, "no_interest");
        if (isGot(e) && e.value < 0 && r.status === "ok") r.warnings = [...r.warnings, "negative_ebit"];
        return r;
      }
      case "roe": return ratio(key, label, owners(p), averaged((x) => raw("equityOwners", x), p), F.returnPct, "equity_not_positive");
      case "capital_employed": return finish(key, label, capital(p));
      case "roce": return ratio(key, label, ebit(p), averaged(capital, p), F.returnPct, "capital_not_positive");
      case "free_cash_flow": return finish(key, label, combine([raw("operatingCashFlow", p), raw("capex", p)], F.freeCashFlow));
      case "cash_conversion": return ratio(key, label, raw("operatingCashFlow", p), raw("netProfit", p), F.multiple, "profit_not_positive");
      case "eps": return finish(key, label, eps(p));
      default: return result(key, label, "unavailable", null, { reason: "missing_input" });
    }
  }

  /** `label` "CURRENT" uses the latest price with trailing earnings; an FY label uses that year's closing price. */
  function valuation(key: CalcKey, label: string): CalcResult {
    const current = label === "CURRENT";
    const latestAnnual = ix.periods("annual").at(-1) ?? null;
    const period = current ? null : byLabel(label);
    if (!current && (!period || period.type !== "annual")) return result(key, label, "unavailable", null, { reason: "needs_full_year" });
    const priced = priceAt(period);
    const balance = period ?? ix.latest("equityOwners")?.period ?? latestAnnual;
    const none = (m: MetricKey) => miss([m]);

    const cap = (): Input => {
      const shares = balance ? raw("sharesOutstanding", balance) : none("sharesOutstanding");
      const anyShares = isGot(shares) || !current ? shares : latestFact("sharesOutstanding");
      const c = combine([priced, anyShares], (a, b) => a * b);
      if (isGot(c) || options.price !== undefined) return c;
      const reported = period ? raw("marketCap", period) : latestFact("marketCap");
      return isGot(reported) ? reported : c;
    };
    const flow = (get: (p: Period) => Input): Input => {
      if (period) return get(period);
      if (ttmPeriod) {
        const t = get(ttmPeriod);
        if (isGot(t)) return t;
      }
      if (!latestAnnual) return miss([], "needs_full_year");
      const y = get(latestAnnual);
      return isGot(y) ? got(y.value, y.ids, [...y.warnings, "latest_year_used"]) : y;
    };
    const ev = (): Input =>
      balance
        ? combine([cap(), debt(balance), raw("nonControllingInterest", balance), raw("cash", balance)], F.enterpriseValue)
        : none("totalAssets");

    const r = ((): CalcResult => {
      switch (key) {
        case "market_cap": return finish(key, label, cap());
        case "enterprise_value": return finish(key, label, ev());
        case "pe": return ratio(key, label, priced, flow(eps), F.multiple, "eps_not_positive");
        case "pb": return ratio(key, label, cap(), balance ? raw("equityOwners", balance) : none("equityOwners"), F.multiple, "equity_not_positive");
        default: return ratio(key, label, ev(), flow(ebitda), F.multiple, "ebitda_not_positive");
      }
    })();
    if (r.status === "ok" && "stale" in priced && priced.stale) return { ...r, status: "stale", reason: "stale_price" };
    return r;
  }
  const latestFact = (m: MetricKey): Input => {
    const f = ix.latest(m);
    return f && f.value !== null ? got(f.value, [f.id]) : miss([m]);
  };

  const cache = new Map<string, CalcResult>();
  const memo = (key: CalcKey, label: string) => {
    const id = `${key}|${label}`;
    let r = cache.get(id);
    if (!r) cache.set(id, (r = calc(key, label)));
    return r;
  };
  return {
    index: ix, calc: memo, ttmPeriod,
    all: (label: string) => CALC_KEYS.map((k) => memo(k, VALUATION_KEYS.includes(k) && label !== "CURRENT" && !/^FY/.test(label) ? "CURRENT" : label)),
    fact: (m: MetricKey, label: string) => { const p = byLabel(label); return p ? ix.fact(m, p) : undefined; },
  };
}

export type Consistency = { grew: number; comparisons: number; spread: number | null };
/** Published formula: how many yearly comparisons grew, and the standard deviation of the growth rates. */
export function revenueConsistency(c: Computer, labels: string[]): Consistency {
  const g = labels.map((l) => c.calc("revenue_growth", l)).filter((r) => r.status === "ok").map((r) => r.value as number);
  const mean = g.reduce((a, b) => a + b, 0) / (g.length || 1);
  return {
    grew: g.filter((x) => x > 0).length,
    comparisons: g.length,
    spread: g.length >= 2 ? Math.sqrt(g.reduce((a, b) => a + (b - mean) ** 2, 0) / g.length) : null,
  };
}
