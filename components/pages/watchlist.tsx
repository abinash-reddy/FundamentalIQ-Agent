"use client";
import { ArrowLeftRight, Star } from "lucide-react";
import { companyHref } from "@/components/common/company-search";
import { EmptyState, PageHeader, PageSkeleton, SampleBadge } from "@/components/common/ui";
import { WatchButton } from "@/components/common/watch-button";
import { Button } from "@/components/ui/button";
import { StorageNotice } from "@/components/workspace/context";
import { Link } from "@/i18n/navigation";
import { createComputer } from "@/lib/finance/compute";
import { useCompanies, useRows, type CompanyRow } from "@/lib/hooks/data";
import { useFormat, useT } from "@/lib/hooks/i18n";

function Table({ rows, title, sample }: { rows: CompanyRow[]; title: string; sample?: boolean }) {
  const t = useT();
  const f = useFormat();
  const ready = rows.filter((r) => r.dataset?.facts.length).slice(0, 4);
  return (
    <section className="space-y-3"><div className="flex flex-wrap items-center gap-3"><h2 className="text-lg font-semibold">{title}</h2>{sample && <SampleBadge />}{ready.length >= 2 && <Button variant="outline" asChild className="ml-auto"><Link href={`/compare?with=${ready.map((r) => r.symbol).join(",")}`}><ArrowLeftRight aria-hidden />{t("watch.compare")}</Link></Button>}</div>
      <ul className="divide-y border-y">{rows.map((c) => {
        const comp = c.dataset && c.dataset.facts.length ? createComputer(c.dataset, "consolidated") : null;
        const l = comp?.index.periods("annual").at(-1)?.label;
        return (
          <li key={c.symbol} className="flex flex-wrap items-center gap-4 py-3">
            <Link href={companyHref(c.symbol)} className="min-w-44 flex-1 py-1 hover:underline"><span className="block font-medium">{c.name}</span><span className="num text-xs text-muted-foreground">{c.symbol}</span></Link>
            {comp && l ? <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">{(["revenue_growth", "net_margin", "roe"] as const).map((k) => <div key={k}><dt className="text-xs text-muted-foreground">{t(`calc.${k}`)} · {f.period(l)}</dt><dd className="num">{f.calc(comp.calc(k, l))}</dd></div>)}</dl> : <span className="text-sm text-muted-foreground">{t("source.none")}</span>}
            <WatchButton symbol={c.symbol} name={c.name} />
          </li>
        );
      })}</ul></section>
  );
}
export function WatchlistPage() {
  const t = useT();
  const { rows, loading, error, retry } = useRows("watchlist");
  const { real, samples } = useCompanies();
  const has = new Set(rows.map((r) => r.symbol));
  const r = real.filter((c) => has.has(c.symbol)), s = samples.filter((c) => has.has(c.symbol));
  return (
    <div className="space-y-7">
      <PageHeader title={t("nav.watchlist")} intro={t("page.watchlist")} />
      {error ? <StorageNotice code={error} retry={retry} /> : loading ? <PageSkeleton /> : !rows.length ? <EmptyState icon={Star} title={t("watch.emptyTitle")} body={t("watch.emptyBody")}><Button asChild><Link href="/companies">{t("nav.companies")}</Link></Button></EmptyState> : <>{r.length > 0 && <Table rows={r} title={t("companies.listed")} />}{s.length > 0 && <Table rows={s} title={t("companies.samples")} sample />}</>}
      <p className="text-xs text-muted-foreground">{t("storage.local")}</p>
    </div>
  );
}
