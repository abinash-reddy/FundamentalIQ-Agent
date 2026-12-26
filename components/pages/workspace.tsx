"use client";
import { ArrowRight, FileUp } from "lucide-react";
import { companyHref, CompanySearch } from "@/components/common/company-search";
import { PageHeader } from "@/components/common/ui";
import { ResearchPanel } from "@/components/report/research-panel";
import { Button } from "@/components/ui/button";
import { CompanyGate, CompanyHead, DataIssues, useCtx, ViewControls } from "@/components/workspace/context";
import { RiskList } from "@/components/workspace/sections";
import { Link } from "@/i18n/navigation";
import type { Dataset } from "@/lib/finance/types";
import type { CompanyRow } from "@/lib/hooks/data";
import { useT } from "@/lib/hooks/i18n";
import { usePrefs } from "@/lib/hooks/prefs";
import { useView } from "@/lib/hooks/view";
import { OverviewCards } from "./overview";

function Body({ row }: { row: CompanyRow & { dataset: Dataset } }) {
  const t = useT();
  const { view } = useView();
  const c = useCtx(row.dataset, view);
  const q = `?company=${encodeURIComponent(row.symbol)}`;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><CompanyHead company={row} level={2} />
        <div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link href={companyHref(row.symbol)}>{t("workspace.full")}<ArrowRight aria-hidden /></Link></Button>{!row.isSample && <Button variant="outline" asChild><Link href={`${companyHref(row.symbol)}/import`}><FileUp aria-hidden />{t("nav.import")}</Link></Button>}</div></div>
      <ViewControls dataset={row.dataset} /><DataIssues dataset={row.dataset} /><OverviewCards c={c} />
      <nav aria-label={t("nav.analysis")} className="flex flex-wrap gap-2">
        {([["/revenue", "section.revenue"], ["/profitability", "section.profitability"], ["/debt", "nav.debt"], ["/cash-flow", "section.cashFlow"], ["/valuation", "section.valuation"]] as const).map(([h, k]) => <Button key={h} variant="secondary" asChild><Link href={`${h}${q}`}>{t(k)}<ArrowRight aria-hidden /></Link></Button>)}
      </nav>
      <RiskList c={c} />
      <ResearchPanel key={`${row.symbol}${view.basis}`} dataset={row.dataset} basis={view.basis} />
    </div>
  );
}
export function WorkspacePage() {
  const t = useT();
  const { view, set } = useView();
  const setPrefs = usePrefs((s) => s.set);
  return (
    <div className="space-y-7">
      <PageHeader title={t("nav.workspace")} intro={t("page.workspace")} />
      {view.company && <CompanySearch className="max-w-xl" onPick={(c) => { setPrefs({ lastCompany: c.symbol }); set({ company: c.symbol }); }} />}
      <CompanyGate symbol={view.company} focused>{(row) => <Body key={row.symbol} row={row} />}</CompanyGate>
    </div>
  );
}
