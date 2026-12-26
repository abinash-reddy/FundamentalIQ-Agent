"use client";
import { ArrowLeft, Printer } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Spark } from "@/components/charts/spark";
import { PageSkeleton, SampleBadge } from "@/components/common/ui";
import { ReportView } from "@/components/report/report-view";
import { Button } from "@/components/ui/button";
import { StorageNotice } from "@/components/workspace/context";
import { Link } from "@/i18n/navigation";
import { buildEvidence } from "@/lib/ai/evidence";
import { useFormat, useT } from "@/lib/hooks/i18n";
import { useReport } from "./reports";

export function PrintPage({ id }: { id: string }) {
  const t = useT();
  const f = useFormat();
  const { report, loading, error, retry } = useReport(id);
  const { resolvedTheme } = useTheme();
  // Paper is always light, whatever the screen theme is.
  useEffect(() => {
    const el = document.documentElement;
    el.classList.remove("dark");
    return () => { if (resolvedTheme === "dark") el.classList.add("dark"); };
  }, [resolvedTheme]);
  if (loading) return <main className="p-6"><PageSkeleton /></main>;
  if (error) return <main className="p-6"><StorageNotice code={error} retry={retry} /></main>;
  if (!report) return <main className="p-6"><h1 className="text-xl">{t("reports.missingTitle")}</h1><Link href="/reports" className="underline">{t("nav.reports")}</Link></main>;
  const ev = buildEvidence(report.input, new Date(report.createdAt));
  const labels = ev.computer.index.periods("annual").map((p) => p.label);
  const c = report.input.company;
  const charts = [["revenue", "fact.revenue"], ["netProfit", "fact.netProfit"], ["operatingCashFlow", "fact.operatingCashFlow"]] as const;
  return (
    <>
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background p-4"><Button variant="ghost" asChild><Link href={`/reports/${id}`}><ArrowLeft aria-hidden />{t("print.back")}</Link></Button><Button onClick={() => window.print()}><Printer aria-hidden />{t("print.now")}</Button><p className="text-sm text-muted-foreground">{t("print.help")}</p></div>
      <main className="mx-auto max-w-[210mm] p-6 print:max-w-none print:p-0" data-testid="print-ready">
        <header className="flex min-h-[80vh] flex-col justify-between break-after-page print:min-h-[240mm]">
          <div className="flex items-center gap-3"><LogoMark className="size-10" /><span className="text-lg font-semibold">FundamentalIQ AI</span></div>
          <div className="space-y-4">{c.isSample && <SampleBadge />}<h1 className="font-serif text-5xl leading-tight">{c.name}</h1><p className="text-lg text-muted-foreground">{c.symbol} · {c.exchange} · {t(`basis.${report.input.basis}`)}</p><p>{t("report.title")} · {f.dateTime(report.createdAt)}</p></div>
          <p className="text-xs leading-relaxed text-muted-foreground">{t("common.disclaimer")}</p>
        </header>
        <section className="keep mb-6 grid grid-cols-3 gap-4 pt-6">{charts.map(([k, l]) => { const v = labels.map((x) => ev.computer.fact(k, x)); return <figure key={k} className="rounded-lg border p-3"><figcaption className="text-xs">{t(l)}</figcaption><Spark values={v.map((x) => x?.value ?? null)} className="my-2 h-16 w-full" /><p className="flex justify-between text-[7pt] text-muted-foreground">{labels.map((x) => <span key={x}>{x.slice(4)}</span>)}</p><p className="num text-xs">{f.fact(v.at(-1))}</p></figure>; })}</section>
        <ReportView report={report} print />
      </main>
    </>
  );
}
