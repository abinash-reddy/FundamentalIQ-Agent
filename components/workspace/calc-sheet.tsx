"use client";
import { X } from "lucide-react";
import { startTransition, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Computer } from "@/lib/finance/compute";
import { FORMULAS, type Term } from "@/lib/finance/formula-text";
import type { CalcKey, CalcResult, Dataset } from "@/lib/finance/types";
import { sourceLine, type T } from "@/lib/export";
import type { Formatter } from "@/lib/format";
import { useT } from "@/lib/hooks/i18n";

export const termText = (term: Term, t: T) => {
  const [kind, key] = term.split(":");
  if (!key) return term;
  if (kind === "f") return t(`fact.${key}`);
  if (kind === "c") return t(`calc.${key}`);
  if (kind === "p") return t("formula.previous", { name: t(`fact.${key}`) });
  return t("formula.average", { name: t(kind === "ac" ? `calc.${key}` : `fact.${key}`) });
};
export function Formula({ k }: { k: CalcKey }) {
  const t = useT();
  const f = FORMULAS[k];
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <span className="inline-flex flex-col items-center text-center">
        <span>{f.num.map((x) => termText(x, t)).join(" ")}</span>
        {f.den && <><span className="my-1.5 h-px w-full bg-foreground" /><span className="sr-only">÷</span><span>{f.den.map((x) => termText(x, t)).join(" ")}</span></>}
      </span>
      {f.times100 && <span className="num">× 100</span>}
    </span>
  );
}
export function calcReason(r: CalcResult, t: T): string | null {
  if (!r.reason) return null;
  if (r.reason === "missing_input" && r.missing?.length) return t("reason.missing_list", { list: r.missing.map((m) => t(`fact.${m}`)).join(", ") });
  return t(`reason.${r.reason}`);
}

export function CalcSheet({ result: r, computer, dataset, format: f, children }: { result: CalcResult; computer: Computer; dataset: Dataset; format: Formatter; children?: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const inputs = r.inputs.map((id) => computer.index.facts.find((x) => x.id === id)).filter((x) => x !== undefined);
  return (
    <Sheet open={open} onOpenChange={(o) => startTransition(() => setOpen(o))}>
      <SheetTrigger asChild>{children ?? <button type="button" className="-mx-1 min-h-11 px-1 text-left text-xs text-brand-text underline underline-offset-4 md:min-h-6">{t("card.how")}<span className="sr-only">: {t(`calc.${r.key}`)}</span></button>}</SheetTrigger>
      <SheetContent showCloseButton={false} className="w-full gap-0 overflow-y-auto p-6 data-[side=right]:sm:max-w-lg">
        <div className="flex items-start justify-between gap-4">
          <div><SheetTitle className="text-xl font-semibold">{t(`calc.${r.key}`)}</SheetTitle><SheetDescription className="mt-1">{f.period(r.period)} · {t(`basis.${r.basis}`)}</SheetDescription></div>
          <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label={t("common.close")}><X aria-hidden /></Button>
        </div>
        <dl className="mt-6 space-y-6">
          <div className="space-y-2"><dt className="text-sm text-muted-foreground">{t("calcSheet.formula")}</dt><dd><Formula k={r.key} /></dd></div>
          <div className="space-y-2">
            <dt className="text-sm text-muted-foreground">{t("calcSheet.inputs")}</dt>
            <dd>
              {inputs.length ? (
                <ul className="divide-y border-y">
                  {inputs.map((x) => (
                    <li key={x.id} className="py-3">
                      <div className="flex justify-between gap-4 text-sm"><span>{t(`fact.${x.metric}`)}<span className="text-muted-foreground"> · {f.period(x.period.label)}</span></span><span className="num text-right">{f.fact(x)}</span></div>
                      <p className="mt-1 text-xs break-words text-muted-foreground">{sourceLine(x, f, t)}{x.source.locator ? ` · ${x.source.locator}` : ""}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm">{r.inputs.includes("input.price") ? t("calcSheet.whatIf") : t("calcSheet.noInputs")}</p>}
            </dd>
          </div>
          <div className="space-y-1"><dt className="text-sm text-muted-foreground">{t("calcSheet.result")}</dt><dd className="num text-2xl">{f.calc(r)}</dd>{calcReason(r, t) && <dd className="text-sm">{calcReason(r, t)}</dd>}</div>
          <div className="space-y-1"><dt className="text-sm text-muted-foreground">{t("calcSheet.convention")}</dt><dd className="text-sm">{t(`convention.${r.key}`)}</dd></div>
          {r.warnings.length > 0 && <div className="space-y-1"><dt className="text-sm text-muted-foreground">{t("calcSheet.notes")}</dt><dd><ul className="list-disc space-y-1 pl-5 text-sm">{r.warnings.map((w) => <li key={w}>{t(`warn.${w}`)}</li>)}</ul></dd></div>}
          {dataset.company.isSample && <dd className="text-xs text-warning">{t("common.sampleNote")}</dd>}
        </dl>
      </SheetContent>
    </Sheet>
  );
}
