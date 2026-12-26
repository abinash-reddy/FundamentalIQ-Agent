"use client";
import { PageHeader } from "@/components/common/ui";
import { CompanyGate, CompanyHead, DataIssues, useCtx, ViewControls } from "@/components/workspace/context";
import { AnalysisSection, type SectionId } from "@/components/workspace/sections";
import type { Dataset } from "@/lib/finance/types";
import type { CompanyRow } from "@/lib/hooks/data";
import { useT } from "@/lib/hooks/i18n";
import { useView } from "@/lib/hooks/view";

function Body({ row, section }: { row: CompanyRow & { dataset: Dataset }; section: SectionId }) {
  const { view } = useView();
  const c = useCtx(row.dataset, view);
  return <div className="space-y-5"><CompanyHead company={row} level={2} /><ViewControls dataset={row.dataset} /><DataIssues dataset={row.dataset} /><AnalysisSection id={section} c={c} /></div>;
}
export function FocusPage({ section }: { section: SectionId }) {
  const t = useT();
  const { view } = useView();
  return (
    <div className="space-y-7">
      <PageHeader title={t(section === "debt" ? "nav.debt" : `section.${section}`)} intro={t(`page.${section}`)} />
      <CompanyGate symbol={view.company} focused>{(row) => <Body key={row.symbol} row={row} section={section} />}</CompanyGate>
    </div>
  );
}
