import { SAMPLES } from "@/data/samples";
import { createComputer, VALUATION_KEYS } from "@/lib/finance/compute";
import type { CalcKey, MetricKey } from "@/lib/finance/types";
import { createFormatter, type Labels } from "@/lib/format";
import type { Locale } from "@/lib/ai/schema";

/** Landing figures come from the same engine and the same fictional sample the workspace uses. */
export function landingData(locale: Locale, t: Labels) {
  const ds = SAMPLES[0];
  const c = createComputer(ds, "consolidated");
  const f = createFormatter(locale, "crore", t);
  const labels = c.index.periods("annual").map((p) => p.label);
  const last = labels[labels.length - 1];
  const fact = (k: MetricKey, l = last) => { const x = c.fact(k, l); return { value: x?.value ?? 0, text: f.fact(x) }; };
  const calc = (k: CalcKey, l = VALUATION_KEYS.includes(k) ? "CURRENT" : last) => { const r = c.calc(k, l); return { value: r.value ?? 0, text: f.calc(r) }; };
  return {
    name: ds.company.name, period: f.period(last), years: labels.map(f.period),
    revenue: labels.map((l) => fact("revenue", l)), profit: labels.map((l) => fact("netProfit", l)), growth: calc("revenue_growth"),
    cards: [
      { label: t("fact.revenue"), text: fact("revenue").text }, { label: t("calc.net_margin"), text: calc("net_margin").text },
      { label: t("calc.debt_to_equity"), text: calc("debt_to_equity").text }, { label: t("calc.free_cash_flow"), text: calc("free_cash_flow").text },
    ],
    cash: { ocf: fact("operatingCashFlow"), capex: { value: -fact("capex").value, text: f.money(-fact("capex").value) }, fcf: calc("free_cash_flow") },
    multiples: (["pe", "pb", "ev_ebitda"] as const).map((k) => ({ key: k, text: calc(k).text })),
    margin: { profit: fact("netProfit").text, revenue: fact("revenue").text, result: calc("net_margin").text },
    ai: { revenue: fact("revenue").text, growth: calc("revenue_growth").text, coverage: calc("interest_coverage").text, cash: calc("free_cash_flow").text },
    risk: { loss: f.period("FY2022"), lossValue: fact("netProfit", "FY2022").text.replace("−", ""), missing: f.period("FY2022"), coverage: calc("interest_coverage").text },
  };
}
export type LandingData = ReturnType<typeof landingData>;
