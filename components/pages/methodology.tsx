"use client";
import { PageHeader } from "@/components/common/ui";
import { Formula } from "@/components/workspace/calc-sheet";
import { CALC_KEYS } from "@/lib/finance/types";
import { useT } from "@/lib/hooks/i18n";

export function MethodologyPage() {
  const t = useT();
  const list = (p: string, n: number) => <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-5 text-muted-foreground">{Array.from({ length: n }, (_, i) => <li key={i}>{t(`${p}${i + 1}`)}</li>)}</ul>;
  return (
    <div className="space-y-10">
      <PageHeader title={t("nav.methodology")} intro={t("page.methodology")} />
      <section aria-labelledby="m1"><h2 id="m1" className="text-xl font-semibold">{t("method.formulas")}</h2>
        <dl className="mt-4 divide-y border-y">{CALC_KEYS.map((k) => <div key={k} id={k} className="grid gap-3 py-5 lg:grid-cols-[13rem_1fr_1fr] lg:gap-8"><dt className="font-medium">{t(`calc.${k}`)}</dt><dd><Formula k={k} /></dd><dd className="text-sm text-muted-foreground">{t(`convention.${k}`)}</dd></div>)}</dl></section>
      <section aria-labelledby="m2"><h2 id="m2" className="text-xl font-semibold">{t("method.statuses")}</h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2">{(["ok", "unavailable", "not_meaningful", "not_applicable", "stale"] as const).map((s) => <div key={s} className="border-l-2 pl-4"><dt className="font-medium">{t(`status.${s}`)}</dt><dd className="text-sm text-muted-foreground">{t(`method.s_${s}`)}</dd></div>)}</dl></section>
      <section aria-labelledby="m3"><h2 id="m3" className="text-xl font-semibold">{t("method.india")}</h2>{list("method.india", 5)}</section>
      <section aria-labelledby="m4"><h2 id="m4" className="text-xl font-semibold">{t("method.sources")}</h2><p className="mt-2 max-w-3xl text-muted-foreground">{t("method.sourcesBody")}</p>{list("method.source", 5)}</section>
      <section aria-labelledby="m5"><h2 id="m5" className="text-xl font-semibold">{t("method.ai")}</h2>{list("method.ai", 4)}</section>
      <section aria-labelledby="m6"><h2 id="m6" className="text-xl font-semibold">{t("method.limits")}</h2>{list("method.limit", 4)}</section>
    </div>
  );
}
