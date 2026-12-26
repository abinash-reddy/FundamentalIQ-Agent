"use client";
import { FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { companyHref } from "@/components/common/company-search";
import { LANGUAGE_NAMES } from "@/components/common/switchers";
import { EmptyState, Notice, PageHeader, PageSkeleton, SampleBadge } from "@/components/common/ui";
import { ExportButtons } from "@/components/report/export-buttons";
import { ReportView } from "@/components/report/report-view";
import { Button } from "@/components/ui/button";
import { StorageNotice } from "@/components/workspace/context";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { SavedReport } from "@/lib/ai/schema";
import { put, remove } from "@/lib/db";
import { useRows } from "@/lib/hooks/data";
import { useFormat, useT } from "@/lib/hooks/i18n";

export function ReportsPage() {
  const t = useT();
  const f = useFormat();
  const { rows, loading, error, retry } = useRows("reports");
  const del = async (r: SavedReport) => {
    try { await remove("reports", r.id); toast(t("reports.deleted"), { action: { label: t("common.undo"), onClick: () => void put("reports", r) } }); } catch { toast.error(t("storage.storage_unavailable")); }
  };
  const list = [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="space-y-7">
      <PageHeader title={t("nav.reports")} intro={t("page.reports")} />
      {error ? <StorageNotice code={error} retry={retry} /> : loading ? <PageSkeleton /> : !list.length ? (
        <EmptyState icon={FileText} title={t("reports.emptyTitle")} body={t("reports.emptyBody")}><Button asChild><Link href="/workspace">{t("nav.open")}</Link></Button><Button asChild variant="outline"><Link href={`${companyHref("DEMO-FORGE")}#ai-report`}>{t("noData.sample")}</Link></Button></EmptyState>
      ) : (
        <ul className="divide-y border-y">{list.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <Link href={`/reports/${r.id}`} className="min-w-0 flex-1 py-1 hover:underline"><span className="block font-medium">{r.input.company.name}</span><span className="block text-sm text-muted-foreground">{f.dateTime(r.createdAt)} · {LANGUAGE_NAMES[r.input.locale]} · {t(`basis.${r.input.basis}`)} · {t(r.interpretation.kind === "ai" ? "report.interpretation" : "report.template")}</span></Link>
            {r.input.company.isSample && <SampleBadge />}
            <Button variant="ghost" size="icon" onClick={() => del(r)} aria-label={t("reports.delete", { name: r.input.company.name })}><Trash2 aria-hidden /></Button>
          </li>))}</ul>
      )}
    </div>
  );
}
export function useReport(id: string) {
  const { rows, loading, error, retry } = useRows("reports");
  return { report: rows.find((r) => r.id === id) ?? null, loading, error, retry };
}
export function ReportPage({ id }: { id: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const { report, loading, error, retry } = useReport(id);
  if (loading) return <PageSkeleton />;
  if (error) return <StorageNotice code={error} retry={retry} />;
  if (!report) return <EmptyState icon={FileText} title={t("reports.missingTitle")} body={t("reports.missingBody")}><Button asChild><Link href="/reports">{t("nav.reports")}</Link></Button></EmptyState>;
  return (
    <div className="space-y-6">
      <PageHeader title={report.input.company.name} intro={`${t("report.created")} ${f.dateTime(report.createdAt)} · ${LANGUAGE_NAMES[report.input.locale]}`}><ExportButtons report={report} /></PageHeader>
      {report.input.locale !== locale && <Notice>{t("reports.otherLanguage", { language: LANGUAGE_NAMES[report.input.locale] })}</Notice>}
      <ReportView report={report} />
    </div>
  );
}
