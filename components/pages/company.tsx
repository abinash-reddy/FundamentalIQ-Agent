"use client";
import { FileUp } from "lucide-react";
import { useEffect } from "react";
import { companyHref } from "@/components/common/company-search";
import { WatchButton } from "@/components/common/watch-button";
import { ResearchPanel } from "@/components/report/research-panel";
import { Button } from "@/components/ui/button";
import { CompanyGate, CompanyHead, DataIssues, useCtx, ViewControls } from "@/components/workspace/context";
import { AnalysisSection, RiskList, type SectionId } from "@/components/workspace/sections";
import { Link } from "@/i18n/navigation";
import { put } from "@/lib/db";
import type { Dataset } from "@/lib/finance/types";
import type { CompanyRow } from "@/lib/hooks/data";
import { useT } from "@/lib/hooks/i18n";
import { usePrefs } from "@/lib/hooks/prefs";
import { useView } from "@/lib/hooks/view";
import { OverviewCards } from "./overview";

const IDS: SectionId[] = ["revenue", "profitability", "debt", "cashFlow", "valuation"];
function Body({ row }: { row: CompanyRow & { dataset: Dataset } }) {
  const t = useT();
  const { view } = useView();
  const c = useCtx(row.dataset, view);
  const name = (s: SectionId) => t(s === "debt" ? "nav.debt" : `section.${s}`);
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4"><CompanyHead company={row} />
        <div className="flex flex-wrap gap-2"><WatchButton symbol={row.symbol} name={row.name} />{!row.isSample && <Button variant="outline" asChild><Link href={`${companyHref(row.symbol)}/import`}><FileUp aria-hidden />{t("nav.import")}</Link></Button>}<Button asChild><a href="#ai-report">{t("ai.title")}</a></Button></div></div>
      <div className="space-y-1"><h2 className="text-sm font-medium">{t("section.businessOverview")}</h2><p className="max-w-3xl text-muted-foreground">{row.isSample ? t(`sampleAbout.${row.symbol}`) : (row.description ?? t("report.notProvided"))}</p></div>
      <ViewControls dataset={row.dataset} /><DataIssues dataset={row.dataset} />
      <OverviewCards c={c} />
      <nav aria-label={t("company.onPage")} className="flex flex-wrap gap-x-5 border-y">{IDS.map((s) => <a key={s} href={`#s-${s}`} className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">{name(s)}</a>)}</nav>
      {IDS.map((s) => <section key={s} id={`s-${s}`} aria-labelledby={`h-${s}`} className="space-y-4 pt-3"><h2 id={`h-${s}`} className="text-xl font-semibold">{name(s)}</h2><AnalysisSection id={s} c={c} /></section>)}
      <RiskList c={c} />
      <ResearchPanel key={view.basis} dataset={row.dataset} basis={view.basis} />
    </div>
  );
}
export function CompanyPage({ symbol }: { symbol: string }) {
  const setPrefs = usePrefs((s) => s.set);
  useEffect(() => { setPrefs({ lastCompany: symbol }); void put("recent", { symbol, at: new Date().toISOString() }).catch(() => undefined); }, [symbol, setPrefs]);
  return <CompanyGate symbol={symbol}>{(row) => <Body row={row} />}</CompanyGate>;
}
