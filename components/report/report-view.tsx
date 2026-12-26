"use client";
import { cn } from "cn";
import { AlertTriangle, BadgeCheck, Calculator, Sparkles } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { SampleBadge } from "@/components/common/ui";
import { buildEvidence, BUSINESS_ID, type Evidence } from "@/lib/ai/evidence";
import { SECTIONS, type SavedReport, type SectionKey, type Statement } from "@/lib/ai/schema";
import { TOKEN } from "@/lib/ai/verify";
import { factOrigin, sourceLine, type T } from "@/lib/export";
import type { Formatter } from "@/lib/format";
import { useFormat, useT } from "@/lib/hooks/i18n";

type Cite = (id: string) => void;
function Prose({ text, ev, f, onCite }: { text: string; ev: Evidence; f: Formatter; onCite?: Cite }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    parts.push(text.slice(last, m.index));
    last = m.index + m[0].length;
    const [, kind, id] = m;
    const shown = kind === "period" ? f.period(id) : kind === "fact" ? f.fact(ev.facts.get(id)) : ev.metrics.has(id) ? f.calc(ev.metrics.get(id)!) : "";
    if (kind === "period" || !onCite) parts.push(<span key={m.index} className={kind === "period" ? "" : "num"}>{shown}</span>);
    else parts.push(<button key={m.index} type="button" onClick={() => onCite(id)} className="num inline min-h-6 rounded-sm bg-background-2 px-1 text-left underline decoration-brand-text decoration-dotted underline-offset-4">{shown}</button>);
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

function Statements({ list, ev, f, t, onCite }: { list: Statement[]; ev: Evidence; f: Formatter; t: T; onCite?: Cite }) {
  return <ul className="space-y-3">{list.map((s, i) => <li key={i} className="keep text-[0.9375rem] leading-relaxed"><Prose text={s.text} ev={ev} f={f} onCite={onCite} /><span className="block text-xs text-muted-foreground">{t(`confidence.${s.confidence}`)}{onCite && s.evidenceIds.filter((i) => i !== BUSINESS_ID).map((id) => <button key={id} type="button" onClick={() => onCite(id)} className="num ml-2 inline min-h-6 underline decoration-dotted underline-offset-2">{evidenceName(id, ev, f, t)}</button>)}</span></li>)}</ul>;
}
const evidenceName = (id: string, ev: Evidence, f: Formatter, t: T) => {
  const x = ev.facts.get(id);
  if (x) return `${t(`fact.${x.metric}`)} ${f.period(x.period.label)}`;
  const m = ev.metrics.get(id);
  return m ? `${t(`calc.${m.key}`)} ${f.period(m.period)}` : id;
};

function LayerTitle({ kind, children, note }: { kind: "verified" | "calculated" | "ai"; children: ReactNode; note: string }) {
  const Icon = { verified: BadgeCheck, calculated: Calculator, ai: Sparkles }[kind];
  return <div className="mb-4 border-b pb-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><Icon className="size-5 text-brand-text" aria-hidden />{children}</h2><p className="text-sm text-muted-foreground">{note}</p></div>;
}

export function ReportView({ report, print = false }: { report: SavedReport; print?: boolean }) {
  const t = useT();
  const f = useFormat();
  const ev = useMemo(() => buildEvidence(report.input, new Date(report.createdAt)), [report]);
  const [cited, setCited] = useState<{ id: string; n: number } | null>(null);
  const { company, basis } = report.input;
  const labels = ev.computer.index.periods("annual").map((p) => p.label);
  const inAnnual = (l: string) => labels.includes(l);
  const facts = [...new Set(report.input.facts.filter((x) => inAnnual(x.period.label)).map((x) => x.metric))];
  const quarterFacts = report.input.facts.filter((x) => !inAnnual(x.period.label));
  const calcs = [...new Set([...ev.metrics.values()].map((m) => m.key))];
  const ai = report.interpretation.kind === "ai";
  const cite: Cite = (id) => {
    setCited({ id, n: (cited?.n ?? 0) + 1 });
    requestAnimationFrame(() => {
      const el = document.getElementById(`ev-${id}`);
      el?.closest("details")?.setAttribute("open", "");
      el?.scrollIntoView({ block: "center", inline: "center", behavior: document.documentElement.dataset.calm === "true" ? "auto" : "smooth" });
      el?.focus({ preventScroll: true });
    });
  };
  const mark = (id: string) => ({ id: `ev-${id}`, tabIndex: -1, ...(cited?.id === id ? { key: `${id}-${cited.n}`, className: "num marked px-3 py-1.5 text-right whitespace-nowrap outline-2 outline-brand-text" } : { key: id, className: "num px-3 py-1.5 text-right whitespace-nowrap" }) });
  const head = (cols: string[]) => <thead><tr className="border-b text-xs text-muted-foreground"><th scope="col" className="sticky left-0 bg-surface py-2 pr-3 text-left font-normal">{t("table.metric")}</th>{cols.map((l) => <th key={l} scope="col" className="px-3 py-2 text-right font-normal whitespace-nowrap">{f.period(l)}</th>)}</tr></thead>;
  const scroller = print ? "" : "overflow-x-auto";
  const cell = "rounded-lg border bg-surface p-4 md:p-6";
  const origins = [...new Set(report.input.facts.map(factOrigin))];
  const row = (s: SectionKey) => (
    <section key={s} className="keep grid gap-2 border-b py-5 last:border-0 md:grid-cols-[13rem_1fr] md:gap-8">
      <h3 className="flex items-start gap-2 font-medium">{s === "risks" && <AlertTriangle className="mt-1 size-4 text-warning" aria-hidden />}{t(`section.${s}`)}</h3>
      {report.body[s].length ? <Statements list={report.body[s]} ev={ev} f={f} t={t} onCite={print ? undefined : cite} /> : <p className="text-sm text-muted-foreground">{t(s === "businessOverview" ? "report.notProvided" : "report.nothing")}</p>}
    </section>
  );
  return (
    <div className="space-y-6">
      {company.isSample && <SampleBadge />}
      <section className={cell} data-testid="interpretation">
        <LayerTitle kind="ai" note={report.interpretation.kind === "ai" ? t("report.modelLine", { model: report.interpretation.model, time: f.dateTime(report.interpretation.generatedAt) }) : t("report.templateNote")}>{t(ai ? "report.interpretation" : "report.template")}</LayerTitle>
        {report.interpretation.kind === "ai" && report.interpretation.dropped > 0 && <p className="mb-2 text-sm text-warning">{t("report.dropped", { count: report.interpretation.dropped })}</p>}
        <div lang={report.input.locale}>{SECTIONS.map(row)}</div>
      </section>
      <section className={cell} data-testid="verified">
        <LayerTitle kind="verified" note={origins.map((o) => t(`originNote.${o}`)).join(" ")}>{t(origins.includes("userEntered") && origins.length === 1 ? "origin.userEntered" : origins.includes("sample") ? "report.sampleData" : "report.verified")}</LayerTitle>
        <p className="mb-2 text-xs text-muted-foreground">{t(`basis.${basis}`)} · {f.unitLabel(company.currency)}</p>
        <div className={scroller} tabIndex={print ? undefined : 0} role={print ? undefined : "region"} aria-label={print ? undefined : t("report.verified")}>
          <table className="w-full text-sm print:text-[8pt]">{head(labels)}<tbody>{facts.map((k) => <tr key={k} className="border-b last:border-0"><th scope="row" className="sticky left-0 bg-surface py-1.5 pr-3 text-left font-normal">{t(`fact.${k}`)}</th>{labels.map((l) => { const x = ev.computer.fact(k, l); const { key, ...p } = mark(x?.id ?? `none-${k}-${l}`); return <td key={key} {...p} className={cn(p.className, x?.value == null && "text-xs text-muted-foreground")} title={x ? sourceLine(x, f, t) : undefined}>{f.fact(x)}{x && factOrigin(x) === "userEntered" && <abbr className="ml-1 no-underline" title={t("origin.userEntered")}>*</abbr>}</td>; })}</tr>)}</tbody></table>
        </div>
        {origins.includes("userEntered") && <p className="mt-2 text-xs text-muted-foreground">* {t("origin.userEntered")}</p>}
        {quarterFacts.length > 0 && !print && (
          <details className="mt-4"><summary className="min-h-11 py-2 text-sm text-brand-text">{t("report.moreFacts", { count: quarterFacts.length })}</summary>
            <div className="max-h-96 overflow-auto"><table className="w-full text-sm"><tbody>{quarterFacts.map((x) => { const { key, ...p } = mark(x.id); return <tr key={x.id} className="border-b"><th scope="row" className="py-1.5 pr-3 text-left font-normal">{t(`fact.${x.metric}`)}</th><td className="px-3 whitespace-nowrap">{f.period(x.period.label)}</td><td key={key} {...p}>{f.fact(x)}</td></tr>; })}</tbody></table></div></details>
        )}
      </section>
      <section className={cell} data-testid="calculated">
        <LayerTitle kind="calculated" note={t("report.calculatedNote")}>{t("report.calculated")}</LayerTitle>
        <div className={scroller} tabIndex={print ? undefined : 0} role={print ? undefined : "region"} aria-label={print ? undefined : t("report.calculated")}>
          <table className="w-full text-sm print:text-[8pt]">{head([...labels, "CURRENT"])}<tbody>{calcs.map((k) => <tr key={k} className="border-b last:border-0"><th scope="row" className="sticky left-0 bg-surface py-1.5 pr-3 text-left font-normal">{t(`calc.${k}`)}</th>{[...labels, "CURRENT"].map((l) => { const m = ev.metrics.get(`${k}.${l}`); const { key, ...p } = mark(`${k}.${l}`); return <td key={key} {...p} className={cn(p.className, m?.value == null && "text-xs text-muted-foreground")}>{m ? f.calc(m) : <span className="sr-only">{t("table.notShown")}</span>}</td>; })}</tr>)}</tbody></table>
        </div>
      </section>
      <section className={cell}>
        <h2 className="text-lg font-semibold">{t("report.sources")}</h2>
        <ul className="mt-3 space-y-2 text-sm">{[...new Map(report.input.facts.map((x) => [`${x.source.document}|${x.source.adapter}`, x])).values()].map((x) => <li key={x.source.document + x.source.adapter} className="break-words">{x.source.adapter === "sample" ? t("report.sampleDocument") : x.source.document} <span className="text-muted-foreground">· {t(`origin.${factOrigin(x)}`)} · {t("table.retrieved")} {f.dateTime(x.retrievedAt)}</span></li>)}</ul>
        <h2 className="mt-6 text-lg font-semibold">{t("report.disclaimerTitle")}</h2><p className="mt-2 text-sm text-muted-foreground">{t("common.disclaimer")}</p>
      </section>
    </div>
  );
}
