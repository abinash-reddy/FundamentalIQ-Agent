"use client";
import { cn } from "cn";
import { ArrowDownUp, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { companyHref } from "@/components/common/company-search";
import { EmptyState, Field, Input, Notice, PageHeader, PageSkeleton, SampleBadge, Segmented, Select } from "@/components/common/ui";
import { Button } from "@/components/ui/button";
import { calcReason } from "@/components/workspace/calc-sheet";
import { StorageNotice } from "@/components/workspace/context";
import { Link } from "@/i18n/navigation";
import { createComputer, VALUATION_KEYS } from "@/lib/finance/compute";
import { CALC_UNIT, type CalcKey, type CalcResult, type Dataset } from "@/lib/finance/types";
import { useCompanies, type CompanyRow } from "@/lib/hooks/data";
import { useFormat, useT } from "@/lib/hooks/i18n";
import { usePrefs } from "@/lib/hooks/prefs";
import { hasBasis, useView } from "@/lib/hooks/view";
import { spring } from "@/lib/motion/tokens";

const KEYS: CalcKey[] = ["revenue_growth", "net_margin", "operating_margin", "debt_to_equity", "roe", "roce", "free_cash_flow", "eps", "pe", "pb", "ev_ebitda"];
type Row = CompanyRow & { dataset: Dataset };

export function ComparePage() {
  const t = useT();
  const { view, set, params } = useView();
  const f = useFormat(view.unit);
  const leases = usePrefs((s) => s.includeLeases);
  const { real, samples, loading, error, retry } = useCompanies();
  const [sort, setSort] = useState<{ key: CalcKey; dir: 1 | -1 } | null>(null);
  const [rates, setRates] = useState<Record<string, { value: string; date: string }>>({});
  const picked = useMemo(() => [...new Set((params.get("with") ?? "").split(",").filter(Boolean))].slice(0, 4), [params]);
  const ready = useMemo(() => [...real, ...samples].filter((c): c is Row => c.dataset !== null && c.dataset.facts.length > 0), [real, samples]);
  const chosenAll = picked.map((s) => ready.find((c) => c.symbol === s)).filter((c) => c !== undefined);
  // Fictional and real companies never share a table, even if a link asks for it.
  const sampleMode = chosenAll[0]?.isSample;
  const chosen = chosenAll.filter((c) => c.isSample === sampleMode);
  const options = ready.filter((c) => !chosen.includes(c) && (sampleMode === undefined || c.isSample === sampleMode));
  const setPicked = (l: string[]) => set({ with: l.join(",") || null });

  const comps = useMemo(() => chosen.map((c) => ({ c, comp: createComputer(c.dataset, view.basis, { includeLeases: leases }) })), [chosen, view.basis, leases]);
  const years = [...new Set(comps.flatMap(({ comp }) => comp.index.periods("annual").map((p) => p.label)))].sort().reverse();
  const common = years.find((y) => comps.every(({ comp }) => comp.index.find(y))) ?? years[0];
  const asked = params.get("year");
  const year = asked && years.includes(asked) ? asked : common;
  const base = chosen[0]?.currency ?? "INR";
  const foreign = [...new Set(chosen.map((c) => c.currency).filter((c) => c !== base))];
  const rate = (cur: string) => { if (cur === base) return 1; const r = rates[cur]; const v = Number(r?.value); return r?.date && v > 0 ? v : null; };
  const rows = comps.map(({ c, comp }) => ({ c, cells: Object.fromEntries(KEYS.map((k) => {
    const r = comp.calc(k, VALUATION_KEYS.includes(k) ? "CURRENT" : (year ?? ""));
    const needs = CALC_UNIT[k] === "money" || CALC_UNIT[k] === "perShare";
    const x = rate(c.currency);
    return [k, needs && c.currency !== base && r.value !== null ? (x === null ? { ...r, value: null, status: "unavailable", reason: "currency_mismatch" } : { ...r, value: r.value * x, currency: base }) : r];
  })) as Record<CalcKey, CalcResult> }));
  if (sort) rows.sort((a, b) => { const x = a.cells[sort.key].value, y = b.cells[sort.key].value; return x === null ? 1 : y === null ? -1 : (x - y) * sort.dir; });
  const ends = new Set(comps.map(({ comp }) => comp.index.find(year ?? "")?.end));
  const warn: string[] = [];
  if (chosen.length > 1) {
    if (comps.some(({ comp }) => !comp.index.find(year ?? ""))) warn.push(t("compare.missingYear", { year: f.period(year ?? "") }));
    else if (ends.size > 1) warn.push(t("compare.yearEnds"));
    if (chosen.some((c) => !hasBasis(c.dataset, view.basis))) warn.push(t("compare.basisMissing", { basis: t(`basis.${view.basis}`) }));
    if (new Set(chosen.map((c) => c.profile)).size > 1 || new Set(chosen.map((c) => c.sector)).size > 1) warn.push(t("compare.industry"));
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("nav.compare")} intro={t("page.compare")} />
      {error && <StorageNotice code={error} retry={retry} />}
      {loading ? <PageSkeleton /> : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-72"><Field label={t("compare.add")} hint={t("compare.limit")}>{(p) => <Select {...p} value="" disabled={chosen.length >= 4 || !options.length} onChange={(e) => { if (e.target.value) setPicked([...chosen.map((c) => c.symbol), e.target.value]); }}><option value="">{t("compare.choose")}</option>{options.map((c) => <option key={c.symbol} value={c.symbol}>{c.name}{c.isSample ? ` (${t("common.sampleBadge")})` : ""}</option>)}</Select>}</Field></div>
            {chosen.map((c) => <Button key={c.symbol} variant="secondary" onClick={() => setPicked(chosen.filter((x) => x !== c).map((x) => x.symbol))} aria-label={t("compare.remove", { name: c.name })}>{c.name}<X aria-hidden /></Button>)}
          </div>
          {sampleMode && <SampleBadge />}
          {chosen.length < 2 ? (
            <EmptyState icon={ArrowDownUp} title={t("compare.emptyTitle")} body={t("compare.emptyBody")}><Button onClick={() => setPicked(samples.map((s) => s.symbol))}>{t("compare.trySamples")}</Button></EmptyState>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Segmented label={t("controls.basis")} value={view.basis} onChange={(v) => set({ basis: v })} options={[{ value: "consolidated", label: t("basis.consolidated") }, { value: "standalone", label: t("basis.standalone") }]} />
                <Select aria-label={t("table.period")} className="w-auto" value={year} onChange={(e) => set({ year: e.target.value })}>{years.map((y) => <option key={y} value={y}>{f.period(y)}</option>)}</Select>
              </div>
              {warn.length > 0 && <Notice tone="warning" title={t("compare.careful")}><ul className="list-disc space-y-1 pl-5">{warn.map((w) => <li key={w}>{w}</li>)}</ul></Notice>}
              {foreign.map((cur) => <div key={cur} className="grid max-w-xl gap-4 rounded-lg border bg-surface p-4 sm:grid-cols-2"><Field label={t("compare.rate", { from: cur, to: base })} hint={t("compare.rateHint")}>{(p) => <Input {...p} inputMode="decimal" value={rates[cur]?.value ?? ""} onChange={(e) => setRates({ ...rates, [cur]: { date: rates[cur]?.date ?? "", value: e.target.value } })} />}</Field><Field label={t("compare.rateDate")}>{(p) => <Input {...p} type="date" value={rates[cur]?.date ?? ""} onChange={(e) => setRates({ ...rates, [cur]: { value: rates[cur]?.value ?? "", date: e.target.value } })} />}</Field></div>)}
              <div className="relative overflow-x-auto rounded-lg border bg-surface" tabIndex={0} role="region" aria-label={t("nav.compare")}>
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-xs text-muted-foreground"><th scope="col" className="sticky left-0 z-10 bg-surface px-4 py-3 text-left font-normal">{t("table.company")}</th>{KEYS.map((k) => <th key={k} scope="col" aria-sort={sort?.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className="px-1 text-right font-normal"><button type="button" onClick={() => setSort({ key: k, dir: sort?.key === k && sort.dir === -1 ? 1 : -1 })} className="inline-flex min-h-11 items-center gap-1 px-2 whitespace-nowrap hover:text-foreground">{t(`calc.${k}`)}<ArrowDownUp className="size-3" aria-hidden /></button></th>)}</tr></thead>
                  <tbody>{rows.map(({ c, cells }) => (
                    <motion.tr key={c.symbol} layout="position" transition={spring.panel} className="border-b last:border-0">
                      <th scope="row" className="sticky left-0 z-10 max-w-36 bg-surface px-4 py-3 text-left font-medium sm:max-w-56"><Link href={companyHref(c.symbol)} className="inline-block min-h-6 hover:underline">{c.name}</Link></th>
                      {KEYS.map((k) => { const r = cells[k]; return <td key={`${k}${sort?.key === k ? sort.dir : ""}`} className={cn("num px-3 py-3 text-right whitespace-nowrap", r.value === null && "font-sans text-xs text-muted-foreground", sort?.key === k && "marked")} title={calcReason(r, t) ?? undefined}>{f.calc(r)}{r.value === null && calcReason(r, t) && <span className="sr-only">. {calcReason(r, t)}</span>}</td>; })}
                    </motion.tr>))}</tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">{f.period(year ?? "")} · {t(`basis.${view.basis}`)} · {f.unitLabel(base)}. {t("compare.valuationNote")}</p>
              <Notice title={t("compare.readTitle")}><ul className="list-disc space-y-1 pl-5"><li>{t("compare.readSize")}</li><li>{t("compare.readSort")}</li></ul></Notice>
            </>
          )}
        </>
      )}
    </div>
  );
}
