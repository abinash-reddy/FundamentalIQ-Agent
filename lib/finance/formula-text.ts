import type { CalcKey, MetricKey } from "./types";

/** Formula terms are translated by the UI: "f:" fact, "c:" calculated, "p:" previous period, "a:" average. */
export type Term = string;
export type FormulaDef = { num: Term[]; den?: Term[]; times100?: boolean };
const f = (k: MetricKey) => `f:${k}`;
const c = (k: CalcKey) => `c:${k}`;

export const FORMULAS: Record<CalcKey, FormulaDef> = {
  revenue_growth: { num: [f("revenue"), "−", "p:revenue"], den: ["p:revenue"], times100: true },
  profit_growth: { num: [f("netProfit"), "−", "p:netProfit"], den: ["p:netProfit"], times100: true },
  operating_margin: { num: [c("operating_profit")], den: [f("revenue")], times100: true },
  net_margin: { num: [f("netProfit")], den: [f("revenue")], times100: true },
  ebitda: { num: [c("operating_profit"), "+", f("depreciation")] },
  operating_profit: { num: [c("ebit"), "−", f("otherIncome")] },
  ebit: { num: [f("profitBeforeTax"), "+", f("financeCost"), "−", f("exceptionalItems")] },
  total_debt: { num: [f("shortTermDebt"), "+", f("longTermDebt")] },
  debt_to_equity: { num: [c("total_debt")], den: [f("equityOwners")] },
  interest_coverage: { num: [c("ebit")], den: [f("financeCost")] },
  roe: { num: [f("netProfitOwners")], den: ["a:equityOwners"], times100: true },
  capital_employed: { num: [f("totalAssets"), "−", f("currentLiabilities")] },
  roce: { num: [c("ebit")], den: ["ac:capital_employed"], times100: true },
  free_cash_flow: { num: [f("operatingCashFlow"), "−", f("capex")] },
  cash_conversion: { num: [f("operatingCashFlow")], den: [f("netProfit")] },
  eps: { num: [f("netProfitOwners")], den: [f("sharesOutstanding")] },
  pe: { num: [f("sharePrice")], den: [c("eps")] },
  market_cap: { num: [f("sharePrice"), "×", f("sharesOutstanding")] },
  pb: { num: [c("market_cap")], den: [f("equityOwners")] },
  enterprise_value: { num: [c("market_cap"), "+", c("total_debt"), "+", f("nonControllingInterest"), "−", f("cash")] },
  ev_ebitda: { num: [c("enterprise_value")], den: [c("ebitda")] },
};
