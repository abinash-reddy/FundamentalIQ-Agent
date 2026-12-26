import type { CalcKey, MetricKey } from "@/lib/finance/types";
import type { Evidence } from "./evidence";
import { SECTIONS, type ReportBody, type SectionKey, type Statement } from "./schema";

export type Translate = (key: string, values?: Record<string, string>) => string;

/** A deterministic report built only from calculated results. Used without a key or when verification fails. */
export function buildTemplateReport(ev: Evidence, t: Translate): ReportBody {
  const body = Object.fromEntries(SECTIONS.map((s) => [s, [] as Statement[]])) as ReportBody;
  const { computer: c } = ev;
  const label = c.index.periods("annual").at(-1)?.label;
  if (!label) return body;
  const period = `{{period:${label}}}`;
  const add = (s: SectionKey, key: string, ids: string[], extra: Record<string, string> = {}) =>
    void body[s].push({ text: t(key, { period, ...extra }), evidenceIds: ids.slice(0, 6), confidence: "high" });
  const m = (k: CalcKey, l = label) => ({ ...c.calc(k, l), token: `{{metric:${k}.${l}}}` });
  const f = (k: MetricKey) => {
    const x = c.fact(k, label);
    return x && x.value !== null ? { id: x.id, value: x.value, token: `{{fact:${x.id}}}` } : null;
  };

  const rev = f("revenue"), g = m("revenue_growth"), profit = f("netProfit");
  if (rev && g.status === "ok") add("revenue", g.value! >= 0 ? "revenueUp" : "revenueDown", [rev.id, g.id], { value: rev.token, change: g.token });
  else if (rev) add("revenue", "revenueOnly", [rev.id], { value: rev.token });
  const nm = m("net_margin"), om = m("operating_margin");
  if (profit) {
    if (profit.value < 0) add("profitability", "loss", [profit.id], { value: profit.token });
    else if (nm.status === "ok") add("profitability", "margin", [profit.id, nm.id], { value: profit.token, margin: nm.token });
  }
  if (om.status === "ok") add("profitability", "operatingMargin", [om.id], { margin: om.token });
  const de = m("debt_to_equity"), ic = m("interest_coverage");
  if (de.status === "ok") add("debtLiquidity", "debtEquity", [de.id], { ratio: de.token });
  if (ic.status === "ok") add("debtLiquidity", "coverage", [ic.id], { ratio: ic.token });
  if (de.status === "not_applicable") add("debtLiquidity", "bankDebt", [de.id]);
  const ocf = f("operatingCashFlow"), fcf = m("free_cash_flow");
  if (ocf) add("cashFlow", ocf.value >= 0 ? "cashIn" : "cashOut", [ocf.id], { value: ocf.token });
  if (fcf.status === "ok") add("cashFlow", "freeCash", [fcf.id], { value: fcf.token });
  const roe = m("roe"), roce = m("roce");
  if (roe.status === "ok") add("returns", "roe", [roe.id], { value: roe.token });
  if (roce.status === "ok") add("returns", "roce", [roce.id], { value: roce.token });
  const pe = m("pe", "CURRENT"), pb = m("pb", "CURRENT");
  if (pe.value !== null) add("valuation", "pe", [pe.id], { value: pe.token });
  if (pb.value !== null) add("valuation", "pb", [pb.id], { value: pb.token });

  if (g.status === "ok" && g.value! > 0) add("strengths", "strengthGrowth", [g.id], { change: g.token });
  if (fcf.status === "ok" && fcf.value! > 0) add("strengths", "strengthCash", [fcf.id], { value: fcf.token });
  if (g.status === "ok" && g.value! < 0) add("weaknesses", "weakGrowth", [g.id], { change: g.token });
  if (profit && profit.value < 0) add("weaknesses", "weakLoss", [profit.id], { value: profit.token });
  if (fcf.status === "ok" && fcf.value! < 0) add("weaknesses", "weakCash", [fcf.id], { value: fcf.token });

  const past = ev.input.facts.filter((x) => x.metric === "netProfit" && x.value !== null && x.value < 0 && x.period.type === "annual").at(-1);
  if (past) add("risks", "riskPastLoss", [past.id], { value: `{{fact:${past.id}}}`, past: `{{period:${past.period.label}}}` });
  if (ic.status === "ok") add("risks", "riskInterest", [ic.id], { ratio: ic.token });
  const npa = f("grossNpa");
  if (npa) add("risks", "riskNpa", [npa.id], { value: npa.token });
  if (!body.risks.length && rev) add("risks", "riskGeneric", [rev.id], { value: rev.token });

  const missing = [...ev.metrics.values()].filter((x) => x.status === "unavailable" && (x.period === label || x.period === "CURRENT") && x.missing?.length).slice(0, 3);
  for (const x of missing) add("missingInformation", "missingMetric", [x.id], { name: t(`calc.${x.key}`), needed: (x.missing ?? []).map((k) => t(`fact.${k}`)).join(", ") });
  if (rev && profit) add("summary", "summary", [rev.id, profit.id], { value: rev.token, profit: profit.token });
  return body;
}
