"use client";
import { cn } from "cn";
import { animate } from "motion/react";
import { useEffect, useRef } from "react";
import { Spark } from "@/components/charts/spark";
import type { ChartCell } from "@/components/charts/fin-chart";
import { Change } from "@/components/common/ui";
import * as F from "@/lib/finance/formulas";
import { previousLabel } from "@/lib/finance/period";
import { CALC_UNIT, FACT_METRICS, isInstant, type CalcKey, type CalcResult, type Fact, type MetricKey } from "@/lib/finance/types";
import { fromUnits } from "@/lib/finance/scale";
import { useCalm } from "@/lib/hooks/prefs";
import { ease } from "@/lib/motion/tokens";
import { CalcSheet, calcReason } from "./calc-sheet";
import type { Ctx } from "./context";

/** Moves from zero to the value once per dataset, never repeatedly, so it cannot look like a live price. */
export function Figure({ value, format, id }: { value: number; format: (v: number) => string; id: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const calm = useCalm();
  const text = format(value);
  const latest = useRef({ value, format });
  useEffect(() => { latest.current = { value, format }; });
  useEffect(() => {
    const el = ref.current;
    if (!el || calm) return;
    const { value: v, format: fmt } = latest.current;
    const run = animate(v * 0.82, v, { duration: 0.4, ease: ease.out, onUpdate: (x) => { el.textContent = fmt(x); }, onComplete: () => { el.textContent = fmt(v); } });
    return () => { run.stop(); el.textContent = latest.current.format(latest.current.value); };
  }, [id, calm]);
  return <><span ref={ref} aria-hidden>{text}</span><span className="sr-only">{text}</span></>;
}

export const calcCell = (c: Ctx, k: CalcKey, l: string): ChartCell => { const r = c.computer.calc(k, l); return { value: r.value === null ? null : scale(c, r.value, CALC_UNIT[k] === "money"), text: c.f.calc(r) }; };
export const factCell = (c: Ctx, k: MetricKey, l: string): ChartCell => { const x = c.computer.fact(k, l); const v = x?.value ?? null; return { value: v === null ? null : scale(c, v, FACT_METRICS[k].unit === "money"), text: c.f.fact(x) }; };
const scale = (c: Ctx, v: number, money: boolean) => (money ? fromUnits(v, c.view.unit) : v);
const missingFact = (c: Ctx, x: Fact | undefined) => {
  if (x?.missingReason && c.dataset.company.isSample) return c.t("card.sampleMissing");
  return c.t(c.view.mode === "quarterly" ? "card.notThisQuarter" : "card.notInSource");
};
export const datasetSource = (c: Ctx) => {
  const docs = [...new Set(c.computer.index.facts.filter((f) => c.labels.includes(f.period.label)).map((f) => (f.source.adapter === "sample" ? c.t("report.sampleDocument") : f.source.document)))];
  return docs.slice(0, 2).join(", ") + (docs.length > 2 ? ` +${docs.length - 2}` : "");
};

type Props = { c: Ctx; label?: string; className?: string } & ({ fact: MetricKey; calc?: never } | { calc: CalcKey; fact?: never });

/** Only these get a green or red change. For debt, bad loans, spending or multiples, "up" is not simply good or bad. */
const HIGHER_IS_BETTER = new Set<string>(["revenue", "netProfit", "netInterestIncome", "operatingCashFlow", "capitalAdequacy", "revenue_growth", "profit_growth", "operating_margin", "net_margin", "ebitda", "operating_profit", "ebit", "interest_coverage", "roe", "roce", "free_cash_flow", "eps"]);

export function MetricCard({ c, label = c.latest, className, ...m }: Props) {
  const { t, f } = c;
  const key = m.fact ?? m.calc;
  const value = (l: string) => (m.fact ? (c.computer.fact(m.fact, l)?.value ?? null) : c.computer.calc(m.calc!, l).value);
  const result: CalcResult | null = m.calc ? c.computer.calc(m.calc, label) : null;
  const factRow = m.fact ? c.computer.fact(m.fact, label) : undefined;
  const v = value(label);
  const prevLabel = previousLabel(label);
  const prev = prevLabel ? value(prevLabel) : null;
  const unit = m.fact ? FACT_METRICS[m.fact].unit : CALC_UNIT[m.calc!];
  const change = v === null || prev === null ? null : unit === "percent" ? { v: v - prev, text: t("card.points", { value: f.num(v - prev, 2) }) } : unit === "ratio" ? { v: v - prev, text: f.num(v - prev, 2) } : (() => { const g = F.growthPct(v, prev); return g === null ? null : { v: g, text: f.percent(g, 1) }; })();
  const source = result
    ? (() => { const first = c.computer.index.facts.find((x) => x.id === result.inputs[0]); return first ? (first.source.adapter === "sample" ? t("report.sampleDocument") : first.source.document) : null; })()
    : factRow ? (factRow.source.adapter === "sample" ? t("report.sampleDocument") : factRow.source.document) : null;
  const when = result ? c.computer.index.facts.find((x) => x.id === result.inputs[0])?.retrievedAt : factRow?.retrievedAt;
  const gold = m.calc === "pe" || m.calc === "pb" || m.calc === "ev_ebitda";
  return (
    <article className={cn("flex min-w-0 flex-col rounded-lg border bg-surface p-4", gold && "border-t-2 border-t-gold", className)} data-testid={`card-${key}`}>
      <h3 className="text-sm text-muted-foreground">{t(m.fact ? `fact.${m.fact}` : `calc.${m.calc}`)}</h3>
      <p className={cn("num mt-1.5 leading-tight", v === null ? "font-sans text-base font-medium" : "text-xl xl:text-[1.375rem]", gold && v !== null && "text-gold")}>
        {v === null ? (result ? f.calc(result) : t("status.unavailable")) : <Figure value={v} format={(x) => f.byUnit(x, unit, c.dataset.company.currency)} id={`${c.dataset.symbol}|${c.dataset.updatedAt}|${key}`} />}
      </p>
      {v === null ? <p className="mt-1 text-xs text-muted-foreground">{result ? calcReason(result, t) : missingFact(c, factRow)}</p>
        : <div className="mt-1 flex min-h-5 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">{change ? <><Change value={change.v} text={change.text} neutral={!HIGHER_IS_BETTER.has(key)} /><span>{t("card.vs", { period: f.period(prevLabel!) })}</span></> : <span>{t("card.noPrevious")}</span>}</div>}
      {result?.status === "stale" && <p className="mt-1 text-xs text-warning">{t("status.stale")}: {calcReason(result, t)}</p>}
      <Spark className="mt-3 h-8 w-full" values={c.labels.map(value)} />
      <div className="mt-auto pt-3 text-xs text-muted-foreground">
        <p>{f.period(label)} · {t(`basis.${c.view.basis}`)}{m.fact && isInstant(m.fact) ? ` · ${t("card.closing")}` : ""}</p>
        {source && <p className="truncate" title={source}>{source}{when ? ` · ${f.date(when)}` : ""}</p>}
        {result && <CalcSheet result={result} computer={c.computer} dataset={c.dataset} format={f} />}
      </div>
    </article>
  );
}
export function CardGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}
