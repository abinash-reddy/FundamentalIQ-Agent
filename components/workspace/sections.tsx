"use client";
import { AlertTriangle } from "lucide-react";
import { useState, type ReactNode } from "react";
import { FinChart, type ChartSeries } from "@/components/charts/fin-chart";
import { Waterfall } from "@/components/charts/waterfall";
import { Field, Input, Notice, SampleBadge } from "@/components/common/ui";
import { createComputer, revenueConsistency } from "@/lib/finance/compute";
import type { CalcKey, MetricKey } from "@/lib/finance/types";
import { useCompanies } from "@/lib/hooks/data";
import { hasBasis } from "@/lib/hooks/view";
import { usePrefs } from "@/lib/hooks/prefs";
import { CalcSheet, calcReason } from "./calc-sheet";
import type { Ctx } from "./context";
import { calcCell, CardGrid, datasetSource, factCell, MetricCard } from "./metrics";

export type SectionId = "revenue" | "profitability" | "debt" | "cashFlow" | "valuation";
type Color = ChartSeries["color"];
const COLORS: Color[] = ["chart-1", "chart-2", "chart-3"];

function Chart({ c, kind, title, metrics, labels = c.labels, gold }: { c: Ctx; kind: "bar" | "line"; title: string; metrics: (`f:${MetricKey}` | `c:${CalcKey}`)[]; labels?: string[]; gold?: boolean }) {
  const { t, f } = c;
  const money = metrics.every((m) => /^f:(?!grossNpa|netNpa|capitalAdequacy|casa|eps)|^c:(free_cash_flow|total_debt|ebitda|ebit|operating_profit)/.test(m));
  const percent = metrics.every((m) => /growth|margin|roe|roce|Npa|capitalAdequacy|casa/.test(m));
  const series = metrics.map((m, i): ChartSeries => {
    const k = m.slice(2);
    return m[0] === "f"
      ? { key: k, label: t(`fact.${k}`), color: COLORS[i], cells: labels.map((l) => factCell(c, k as MetricKey, l)) }
      : { key: k, label: t(`calc.${k}`), color: gold && i === 0 ? "gold" : COLORS[i], cells: labels.map((l) => calcCell(c, k as CalcKey, l)) };
  });
  return (
    <FinChart
      kind={kind} title={title} periods={labels.map(f.period)} series={series} source={datasetSource(c)} sample={c.dataset.company.isSample}
      subtitle={`${money ? f.unitLabel(c.dataset.company.currency) : percent ? "%" : "×"} · ${t(`basis.${c.view.basis}`)}`}
      axis={(v) => (percent ? `${f.num(v, 1, 0)}%` : f.num(v, Math.abs(v) < 10 ? 1 : 0, 0))}
    />
  );
}
const Pair = ({ children }: { children: ReactNode }) => <div className="grid gap-4 xl:grid-cols-2">{children}</div>;

function Revenue({ c }: { c: Ctx }) {
  const { t, f } = c;
  const years = c.computer.index.periods("annual").map((p) => p.label);
  const quarters = c.computer.index.periods("quarter").slice(-8).map((p) => p.label);
  const k = revenueConsistency(c.computer, years);
  return (
    <>
      <CardGrid><MetricCard c={c} fact="revenue" /><MetricCard c={c} calc="revenue_growth" />{c.bank ? <MetricCard c={c} fact="netInterestIncome" /> : <MetricCard c={c} fact="otherIncome" />}
        <article className="rounded-lg border bg-surface p-4"><h3 className="text-sm text-muted-foreground">{t("consistency.title")}</h3>
          <p className="mt-1.5 text-xl">{k.comparisons ? t("consistency.value", { grew: k.grew, total: k.comparisons }) : t("status.unavailable")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{k.spread !== null ? t("consistency.spread", { value: f.num(k.spread, 1) }) : t("consistency.need")}</p>
          <p className="mt-3 text-xs text-muted-foreground">{t("consistency.formula")}</p></article>
      </CardGrid>
      <Pair><Chart c={c} kind="bar" title={t("charts.revenue")} metrics={["f:revenue"]} /><Chart c={c} kind="bar" title={t("charts.growth")} metrics={["c:revenue_growth"]} /></Pair>
      {c.view.mode === "annual" && quarters.length > 0 && <Chart c={c} kind="bar" title={t("charts.quarterly")} metrics={["f:revenue"]} labels={quarters} />}
    </>
  );
}

function Profitability({ c }: { c: Ctx }) {
  const { t } = c;
  return (
    <>
      <CardGrid>{!c.bank && <MetricCard c={c} calc="operating_profit" />}<MetricCard c={c} fact="netProfit" />{!c.bank && <MetricCard c={c} calc="operating_margin" />}<MetricCard c={c} calc="net_margin" /><MetricCard c={c} calc="roe" /><MetricCard c={c} calc="roce" /></CardGrid>
      <Pair>
        <Chart c={c} kind="bar" title={t("charts.profit")} metrics={c.bank ? ["f:netInterestIncome", "f:netProfit"] : ["c:operating_profit", "f:netProfit"]} />
        <Chart c={c} kind="line" title={t("charts.margins")} metrics={c.bank ? ["c:net_margin"] : ["c:operating_margin", "c:net_margin"]} />
      </Pair>
      {c.view.mode === "annual" ? <Chart c={c} kind="line" title={t("charts.returns")} metrics={c.bank ? ["c:roe"] : ["c:roe", "c:roce"]} /> : <Notice>{t("reason.needs_full_year")}</Notice>}
    </>
  );
}

function Debt({ c }: { c: Ctx }) {
  const { t } = c;
  if (c.bank)
    return (
      <>
        <Notice title={t("bank.debtTitle")}>{t("bank.debtBody")}</Notice>
        <CardGrid><MetricCard c={c} fact="deposits" /><MetricCard c={c} fact="advances" /><MetricCard c={c} fact="grossNpa" /><MetricCard c={c} fact="netNpa" /><MetricCard c={c} fact="capitalAdequacy" /><MetricCard c={c} fact="casa" /><MetricCard c={c} fact="provisions" /><MetricCard c={c} calc="debt_to_equity" /></CardGrid>
        <Pair><Chart c={c} kind="bar" title={t("charts.depositsAdvances")} metrics={["f:deposits", "f:advances"]} /><Chart c={c} kind="line" title={t("charts.npa")} metrics={["f:grossNpa", "f:netNpa"]} /></Pair>
        <Chart c={c} kind="line" title={t("charts.capital")} metrics={["f:capitalAdequacy", "f:casa"]} />
      </>
    );
  return (
    <>
      <CardGrid><MetricCard c={c} calc="total_debt" /><MetricCard c={c} calc="debt_to_equity" /><MetricCard c={c} calc="interest_coverage" /><MetricCard c={c} fact="cash" /><MetricCard c={c} fact="leaseLiabilities" /><MetricCard c={c} fact="currentInvestments" /></CardGrid>
      <Pair><Chart c={c} kind="bar" title={t("charts.debtCash")} metrics={["c:total_debt", "f:cash"]} /><Chart c={c} kind="line" title={t("charts.debtEquity")} metrics={["c:debt_to_equity"]} /></Pair>
      <Chart c={c} kind="line" title={t("charts.coverage")} metrics={["c:interest_coverage"]} />
    </>
  );
}

function CashFlow({ c }: { c: Ctx }) {
  const { t, f } = c;
  const fcf = c.computer.calc("free_cash_flow", c.latest), ocf = c.computer.fact("operatingCashFlow", c.latest), cap = c.computer.fact("capex", c.latest);
  const ready = fcf.value !== null && ocf?.value != null && cap?.value != null;
  return (
    <>
      {c.bank && <Notice title={t("bank.cashTitle")}>{t("bank.cashBody")}</Notice>}
      {c.view.mode === "quarterly" && <Notice>{t("cash.quarterNote")}</Notice>}
      <CardGrid><MetricCard c={c} fact="operatingCashFlow" />{!c.bank && <><MetricCard c={c} fact="capex" /><MetricCard c={c} calc="free_cash_flow" /><MetricCard c={c} calc="cash_conversion" /></>}{c.bank && <><MetricCard c={c} fact="investingCashFlow" /><MetricCard c={c} fact="financingCashFlow" /></>}</CardGrid>
      {ready && (
        <figure className="rounded-lg border bg-surface p-4 md:p-5"><figcaption className="mb-5"><h3 className="font-medium">{t("charts.waterfall")}</h3><p className="text-xs text-muted-foreground">{f.period(c.latest)} · {f.unitLabel(c.dataset.company.currency)}</p></figcaption>
          <Waterfall title={t("charts.waterfall")} steps={[
            { label: t("fact.operatingCashFlow"), value: ocf!.value!, text: f.money(ocf!.value!, ocf!.currency) },
            { label: t("cash.less", { name: t("fact.capex") }), value: -Math.abs(cap!.value!), text: f.money(-Math.abs(cap!.value!), cap!.currency) },
            { label: t("calc.free_cash_flow"), value: fcf.value!, text: f.calc(fcf), total: true },
          ]} /></figure>
      )}
      <Pair><Chart c={c} kind="bar" title={t("charts.cashFlows")} metrics={["f:operatingCashFlow", "f:investingCashFlow", "f:financingCashFlow"]} />{!c.bank && <Chart c={c} kind="line" title={t("charts.conversion")} metrics={["c:cash_conversion"]} />}</Pair>
    </>
  );
}

function Valuation({ c }: { c: Ctx }) {
  const { t, f, dataset } = c;
  const leases = usePrefs((s) => s.includeLeases);
  const { real, samples } = useCompanies();
  const base = c.computer.index.latest("sharePrice");
  const [typed, setTyped] = useState("");
  const price = typed.trim() === "" ? (base?.value ?? null) : Number(typed);
  const valid = price !== null && Number.isFinite(price) && price > 0;
  const what = valid && price !== null ? createComputer(dataset, c.view.basis, { price, includeLeases: leases }) : null;
  const years = c.computer.index.periods("annual").map((p) => p.label);
  const keys: CalcKey[] = c.bank ? ["pe", "pb"] : ["pe", "pb", "ev_ebitda"];
  const hasHistory = years.some((y) => c.computer.calc("pe", y).value !== null || c.computer.calc("pb", y).value !== null);
  const peers = (dataset.company.isSample ? samples : real).filter((x) => x.dataset && x.symbol !== dataset.symbol && x.sector === dataset.company.sector && hasBasis(x.dataset, c.view.basis));
  return (
    <>
      <CardGrid><MetricCard c={c} calc="pe" label="CURRENT" /><MetricCard c={c} calc="pb" label="CURRENT" /><MetricCard c={c} calc="ev_ebitda" label="CURRENT" /><MetricCard c={c} calc="market_cap" label="CURRENT" /></CardGrid>
      <Notice title={t("valuation.limitsTitle")}><ul className="list-disc space-y-1 pl-5"><li>{t("valuation.limitLow")}</li><li>{t("valuation.limitIndustry")}</li><li>{t("valuation.limitDebt")}</li></ul></Notice>
      <section className="rounded-lg border border-t-2 border-t-gold bg-surface p-4 md:p-6" aria-labelledby="whatif">
        <h3 id="whatif" className="font-medium">{t("whatIf.title")}</h3><p className="text-sm text-muted-foreground">{t("whatIf.body")}</p>
        {base?.value != null && <p className="mt-2 text-xs text-muted-foreground">{t("whatIf.stored", { price: f.perShare(base.value, base.currency), date: f.date(base.period.end) })}</p>}
        <div className="mt-4 grid items-end gap-4 md:grid-cols-[12rem_1fr]">
          <Field label={t("whatIf.price")} error={typed && !valid ? t("whatIf.invalid") : undefined}>{(p) => <Input {...p} inputMode="decimal" value={typed} placeholder={base?.value != null ? String(base.value) : ""} onChange={(e) => setTyped(e.target.value)} className={typed && !valid ? "nudge" : ""} />}</Field>
          {base?.value != null && <input type="range" aria-label={t("whatIf.slider")} min={Math.round(base.value * 0.5)} max={Math.round(base.value * 1.5)} value={valid ? Math.round(price!) : Math.round(base.value)} onChange={(e) => setTyped(e.target.value)} className="h-11 w-full accent-[var(--gold)]" />}
        </div>
        <dl className="mt-5 grid gap-4 sm:grid-cols-3" aria-live="polite">
          {keys.map((k) => { const r = what?.calc(k, "CURRENT"); return <div key={k} className="border-l-2 border-l-gold pl-3"><dt className="text-sm text-muted-foreground">{t(`calc.${k}`)}</dt><dd className="num text-xl text-gold">{r ? f.calc(r) : t("status.unavailable")}</dd>{r && r.value === null && <dd className="text-xs text-muted-foreground">{calcReason(r, t)}</dd>}{r && <dd><CalcSheet result={r} computer={what!} dataset={dataset} format={f} /></dd>}</div>; })}
        </dl>
      </section>
      {hasHistory ? <Pair><Chart c={c} kind="line" title={t("charts.peHistory")} metrics={["c:pe"]} labels={years} gold /><Chart c={c} kind="line" title={t("charts.pbHistory")} metrics={["c:pb"]} labels={years} gold /></Pair> : <Notice>{t("valuation.noHistory")}</Notice>}
      <Pair><MiniTable c={c} title={t("valuation.context")} rows={[["profit_growth", c.latest], ...(c.bank ? [] : [["free_cash_flow", c.latest] as [CalcKey, string]]), ["roe", c.latest]]} />
        <section className="rounded-lg border bg-surface p-4 md:p-5"><h3 className="font-medium">{t("valuation.peers")}</h3>
          {peers.length ? <ul className="mt-3 divide-y text-sm">{peers.map((p) => { const pc = createComputer(p.dataset!, c.view.basis); return <li key={p.symbol} className="flex justify-between gap-4 py-2"><span>{p.name}</span><span className="num">{t("calc.pe")} {f.calc(pc.calc("pe", "CURRENT"))}</span></li>; })}</ul> : <p className="mt-2 text-sm text-muted-foreground">{t("valuation.noPeers")}</p>}</section></Pair>
    </>
  );
}
function MiniTable({ c, title, rows }: { c: Ctx; title: string; rows: [CalcKey, string][] }) {
  return <section className="rounded-lg border bg-surface p-4 md:p-5"><h3 className="font-medium">{title}</h3><dl className="mt-3 divide-y text-sm">{rows.map(([k, l]) => { const r = c.computer.calc(k, l); return <div key={k} className="flex justify-between gap-4 py-2"><dt>{c.t(`calc.${k}`)} <span className="text-muted-foreground">· {c.f.period(l)}</span></dt><dd className="num">{c.f.calc(r)}</dd></div>; })}</dl></section>;
}

export function AnalysisSection({ id, c }: { id: SectionId; c: Ctx }) {
  const { t } = c;
  if (!c.labels.length) return <Notice tone="warning" title={t("empty.noPeriodsTitle")}>{t("empty.noPeriodsBody")}</Notice>;
  const Body = { revenue: Revenue, profitability: Profitability, debt: Debt, cashFlow: CashFlow, valuation: Valuation }[id];
  return <div className="space-y-4">{c.dataset.company.profile === "insurance" && <Notice tone="warning">{t("reason.profile_insurance")}</Notice>}<Body c={c} /></div>;
}

export type RiskSignal = { key: string; severity: "watch" | "high"; calc?: CalcKey; text: string };
/** Plain checks on calculated results. Each one states the figure it is based on; there is no overall score. */
export function riskSignals(c: Ctx): RiskSignal[] {
  const { t, f, computer } = c;
  const l = computer.index.periods("annual").at(-1)?.label;
  if (!l) return [];
  const out: RiskSignal[] = [];
  const at = (k: CalcKey) => computer.calc(k, l);
  const p = f.period(l);
  const g = at("revenue_growth"), ic = at("interest_coverage"), fcf = at("free_cash_flow"), cc = at("cash_conversion"), np = computer.fact("netProfit", l);
  if (np?.value != null && np.value < 0) out.push({ key: "loss", severity: "high", text: t("risk.loss", { period: p, value: f.money(-np.value, np.currency) }) });
  if (ic.value !== null && ic.value < 1) out.push({ key: "coverage", severity: "high", calc: "interest_coverage", text: t("risk.coverage", { value: f.calc(ic) }) });
  if (g.value !== null && g.value < 0) out.push({ key: "growth", severity: "watch", calc: "revenue_growth", text: t("risk.growth", { value: f.calc(g) }) });
  if (fcf.value !== null && fcf.value < 0) out.push({ key: "fcf", severity: "watch", calc: "free_cash_flow", text: t("risk.fcf", { value: f.calc(fcf) }) });
  if (cc.value !== null && cc.value < 0.8) out.push({ key: "conversion", severity: "watch", calc: "cash_conversion", text: t("risk.conversion", { value: f.calc(cc) }) });
  const past = computer.index.facts.filter((x) => x.metric === "netProfit" && x.value !== null && x.value < 0 && x.period.label !== l);
  for (const x of past.slice(-2)) out.push({ key: `past-${x.id}`, severity: "watch", text: t("risk.pastLoss", { period: f.period(x.period.label), value: f.money(-(x.value ?? 0), x.currency) }) });
  const gap = computer.index.facts.filter((x) => x.value === null).length;
  if (gap) out.push({ key: "gaps", severity: "watch", text: t("risk.gaps", { count: gap }) });
  return out;
}
export function RiskList({ c }: { c: Ctx }) {
  const list = riskSignals(c);
  const { t } = c;
  return (
    <section className="rounded-lg border bg-surface p-4 md:p-5" aria-labelledby="risks"><h3 id="risks" className="font-medium">{t("risk.title")}</h3><p className="text-xs text-muted-foreground">{t("risk.intro")}</p>
      {list.length ? <ul className="mt-3 divide-y">{list.map((r) => <li key={r.key} className="flex gap-3 py-2.5 text-sm"><AlertTriangle className={r.severity === "high" ? "mt-0.5 size-4 shrink-0 text-negative" : "mt-0.5 size-4 shrink-0 text-warning"} aria-hidden /><span><span className="font-medium">{t(`risk.${r.severity}`)}: </span>{r.text}</span></li>)}</ul> : <p className="mt-3 text-sm">{t("risk.none")}</p>}
      {c.dataset.company.isSample && <SampleBadge className="mt-3" />}</section>
  );
}
