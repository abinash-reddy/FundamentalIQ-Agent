"use client";
import { cn } from "cn";
import { FileUp, SearchX } from "lucide-react";
import { useMemo, ViewTransition, type ReactNode } from "react";
import { companyHref, CompanySearch, StatusTag } from "@/components/common/company-search";
import { EmptyState, Notice, PageSkeleton, SampleBadge, Segmented, Select } from "@/components/common/ui";
import { WatchButton } from "@/components/common/watch-button";
import { Button } from "@/components/ui/button";
import { SAMPLES } from "@/data/samples";
import { Link } from "@/i18n/navigation";
import { createComputer, type Computer } from "@/lib/finance/compute";
import type { Dataset, Period } from "@/lib/finance/types";
import { validateDataset } from "@/lib/finance/validate";
import { DISPLAY_UNITS, type DisplayUnit, type Formatter } from "@/lib/format";
import { useCompany, type CompanyRow } from "@/lib/hooks/data";
import { useFormat, useT } from "@/lib/hooks/i18n";
import { usePrefs } from "@/lib/hooks/prefs";
import { hasBasis, useView, visiblePeriods, type View } from "@/lib/hooks/view";
import type { T } from "@/lib/export";

export type Ctx = { dataset: Dataset; computer: Computer; periods: Period[]; labels: string[]; latest: string; f: Formatter; t: T; view: View; bank: boolean };

export function useCtx(dataset: Dataset, view: View): Ctx {
  const t = useT();
  const f = useFormat(view.unit);
  const includeLeases = usePrefs((s) => s.includeLeases);
  const computer = useMemo(() => createComputer(dataset, view.basis, { includeLeases }), [dataset, view.basis, includeLeases]);
  const periods = useMemo(() => visiblePeriods(dataset, view), [dataset, view]);
  const labels = periods.map((p) => p.label);
  return { dataset, computer, periods, labels, latest: labels.at(-1) ?? "", f, t, view, bank: dataset.company.profile === "bank" || dataset.company.profile === "nbfc" };
}

export function ViewControls({ dataset }: { dataset: Dataset }) {
  const t = useT();
  const { view, set } = useView();
  const leases = usePrefs((s) => s.includeLeases);
  const setPrefs = usePrefs((s) => s.set);
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Segmented label={t("controls.view")} value={view.mode} onChange={(v) => set({ view: v })} options={[{ value: "annual", label: t("controls.annual") }, { value: "quarterly", label: t("controls.quarterly") }]} />
      <Segmented label={t("controls.basis")} value={view.basis} onChange={(v) => set({ basis: v })} options={(["consolidated", "standalone"] as const).map((b) => ({ value: b, label: t(`basis.${b}`), disabled: !hasBasis(dataset, b) && view.basis !== b }))} />
      <Segmented label={t("controls.range")} value={view.range} onChange={(v) => set({ range: v })} options={(["3", "5", "all"] as const).map((r) => ({ value: r, label: t(view.mode === "annual" ? `range.y${r}` : `range.q${r}`) }))} />
      <Select aria-label={t("controls.unit")} value={view.unit} onChange={(e) => { set({ unit: e.target.value }); setPrefs({ unit: e.target.value as DisplayUnit }); }} className="w-auto">
        {DISPLAY_UNITS.map((u) => <option key={u} value={u}>{t(`unit.${u}`)}</option>)}
      </Select>
      <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-9"><input type="checkbox" checked={leases} onChange={(e) => setPrefs({ includeLeases: e.target.checked })} className="size-4 accent-[var(--brand)]" />{t("controls.leases")}</label>
    </div>
  );
}

export function CompanyHead({ company, level = 1 }: { company: CompanyRow; level?: 1 | 2 }) {
  const t = useT();
  const H = level === 1 ? "h1" : "h2";
  return (
    <ViewTransition name={`company-${company.symbol.replace(/[^A-Z0-9]/g, "_")}`} share="company-head" default="none">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><H className="text-2xl font-semibold tracking-tight md:text-3xl">{company.name}</H><StatusTag status={company.status} sample={company.isSample} /></div>
        <p className="text-sm text-muted-foreground"><span className="num">{company.symbol}</span> · {company.exchange} · {t(`sector.${sectorKey(company.sector)}`) }{company.isin ? <> · <span className="num">{company.isin}</span></> : null}</p>
      </div>
    </ViewTransition>
  );
}
const SECTORS: Record<string, string> = {
  "Industrial manufacturing": "manufacturing", "IT services": "it", "Private bank": "bank", "Oil, gas and conglomerate": "oil",
  Automobiles: "auto", "Consumer goods": "consumer", "Engineering and construction": "engineering",
};
const sectorKey = (s: string) => SECTORS[s] ?? "other";

export function StorageNotice({ code, retry }: { code: string; retry: () => void }) {
  const t = useT();
  return <Notice tone="negative" title={t(`storage.${code}`)} action={<Button variant="outline" onClick={retry}>{t("common.retry")}</Button>}>{t("storage.help")}</Notice>;
}

export function SampleLinks() {
  const t = useT();
  return <>{SAMPLES.map((s) => <Button key={s.symbol} variant="outline" asChild className="h-auto min-h-11 whitespace-normal"><Link href={companyHref(s.symbol)}>{s.company.name}</Link></Button>)}<span className="sr-only">{t("common.sampleBadge")}</span></>;
}

/** Resolves the selected company and shows a designed state for every way it can be missing. */
export function CompanyGate({ symbol, focused = false, children }: { symbol: string | null; focused?: boolean; children: (c: CompanyRow & { dataset: Dataset }) => ReactNode }) {
  const t = useT();
  const { company, loading, error, retry } = useCompany(symbol);
  const { set } = useView();
  const setPrefs = usePrefs((s) => s.set);
  if (symbol && loading) return <PageSkeleton />;
  if (error) return <StorageNotice code={error} retry={retry} />;
  if (!symbol || !company)
    return (
      <div className="space-y-5">
        <EmptyState icon={SearchX} title={t(symbol ? "empty.unknownTitle" : "empty.pickTitle")} body={t(symbol ? "empty.unknownBody" : "empty.pickBody")}>
          {focused ? SAMPLES.map((s) => <Button key={s.symbol} variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => { setPrefs({ lastCompany: s.symbol }); set({ company: s.symbol }); }}>{s.company.name}</Button>) : <SampleLinks />}
          <SampleBadge className="self-center" />
        </EmptyState>
        <CompanySearch size="lg" onPick={focused ? (c) => { setPrefs({ lastCompany: c.symbol }); set({ company: c.symbol }); } : undefined} />
      </div>
    );
  if (!company.dataset || company.status === "none") return <NoData company={company} />;
  return <>{children(company as CompanyRow & { dataset: Dataset })}</>;
}

export const FILING_URL = "https://www.nseindia.com/companies-listing/corporate-filings-financial-results";
export function NoData({ company }: { company: CompanyRow }) {
  const t = useT();
  return (
    <div className="space-y-7">
      <CompanyHead company={company} />
      <section className="rounded-lg border bg-surface p-5 md:p-8" aria-labelledby="nodata">
        <h2 id="nodata" className="text-xl font-semibold">{t("noData.title")}</h2>
        <p className="mt-1.5 max-w-2xl text-muted-foreground">{t("noData.body")}</p>
        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {[1, 2, 3].map((n) => <li key={n} className="border-t-2 border-t-brand-text pt-3"><p className="num text-sm text-brand-text">{n}</p><p className="mt-1 font-medium">{t(`noData.step${n}Title`)}</p><p className="mt-1 text-sm text-muted-foreground">{t(`noData.step${n}Body`)}</p></li>)}
        </ol>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link href={`${companyHref(company.symbol)}/import`}><FileUp aria-hidden />{t("noData.upload")}</Link></Button>
          <Button asChild size="lg" variant="outline"><a href={FILING_URL} target="_blank" rel="noreferrer">{t("noData.filings")}</a></Button>
          <Button asChild size="lg" variant="ghost"><Link href={companyHref(SAMPLES[company.profile === "bank" ? 2 : 0].symbol)}>{t("noData.sample")}</Link></Button>
        </div>
      </section>
      <WatchButton symbol={company.symbol} name={company.name} />
    </div>
  );
}

export function DataIssues({ dataset }: { dataset: Dataset }) {
  const t = useT();
  const issues = useMemo(() => validateDataset(dataset).filter((i) => i.level !== "pass"), [dataset]);
  if (!issues.length) return null;
  return <Notice tone="warning" title={t("issues.title")}><IssueList issues={issues} /></Notice>;
}
export function IssueList({ issues }: { issues: ReturnType<typeof validateDataset> }) {
  const t = useT();
  const f = useFormat();
  return (
    <ul className="space-y-1">
      {issues.map((i, n) => {
        const p = { ...i.params };
        if (typeof p.metric === "string") p.metric = t(`fact.${p.metric}`);
        if (typeof p.date === "string") p.date = f.date(p.date);
        return <li key={n} className={cn(i.level === "block" && "text-negative")}>{t(`level.${i.level}`)}: {t(`issue.${i.code}`, p)}</li>;
      })}
    </ul>
  );
}
