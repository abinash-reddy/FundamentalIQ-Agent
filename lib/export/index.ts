import { buildEvidence, BUSINESS_ID, type Evidence } from "@/lib/ai/evidence";
import { SECTIONS, type SavedReport } from "@/lib/ai/schema";
import { TOKEN } from "@/lib/ai/verify";
import { CALC_UNIT, FACT_METRICS, type Fact } from "@/lib/finance/types";
import type { Formatter } from "@/lib/format";

/** `t` reads any key from the full message tree. */
export type T = (key: string, values?: Record<string, string | number>) => string;
export type ExportKind = "md" | "json" | "csv";
export const EXPORT_VERSION = 1;

export const factOrigin = (f: Pick<Fact, "source">): "verified" | "userEntered" | "sample" =>
  f.source.adapter === "sample" ? "sample" : f.source.adapter === "manual" || f.source.adapter === "price" ? "userEntered" : "verified";

export function renderTokens(text: string, ev: Evidence, f: Formatter): string {
  return text.replace(TOKEN, (_, kind: string, id: string) => {
    if (kind === "period") return f.period(id);
    if (kind === "fact") return f.fact(ev.facts.get(id));
    const m = ev.metrics.get(id);
    return m ? f.calc(m) : "";
  });
}
export const sourceLine = (x: Fact, f: Formatter, t: T) =>
  [x.source.adapter === "sample" ? t("report.sampleDocument") : x.source.document, x.source.page ? t("report.page", { page: x.source.page }) : null, f.period(x.period.label), t(`basis.${x.basis}`), f.dateTime(x.retrievedAt)].filter(Boolean).join(" · ");

const mdText = (s: string) => s.replace(/([\\`*_{}[\]<>#|])/g, "\\$1").replace(/\r?\n/g, " ");
/** Spreadsheet formulas start with these characters; genuine numbers are written unquoted and untouched. */
export const csvText = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;

export function toMarkdown(r: SavedReport, f: Formatter, t: T): string {
  const ev = buildEvidence(r.input, new Date(r.createdAt));
  const { company } = r.input;
  const out: string[] = [`# ${mdText(company.name)} (${mdText(company.symbol)})`, ""];
  if (company.isSample) out.push(`**${t("common.sampleBadge")}** – ${t("common.sampleNote")}`, "");
  out.push(`${t("report.created")}: ${f.dateTime(r.createdAt)} · ${t(`basis.${r.input.basis}`)} · ${f.unitLabel(company.currency)}`, "");
  const labels = ev.computer.index.periods("annual").map((p) => p.label);

  out.push(`## ${t("report.verified")}`, "", `| ${t("table.metric")} | ${labels.map(f.period).join(" | ")} |`, `| --- |${labels.map(() => " ---: |").join("")}`);
  for (const k of [...new Set(r.input.facts.filter((x) => labels.includes(x.period.label)).map((x) => x.metric))])
    out.push(`| ${t(`fact.${k}`)} | ${labels.map((l) => f.fact(ev.computer.fact(k, l))).join(" | ")} |`);
  out.push("", `## ${t("report.calculated")}`, "", `| ${t("table.metric")} | ${[...labels, "CURRENT"].map(f.period).join(" | ")} |`, `| --- |${[...labels, "x"].map(() => " ---: |").join("")}`);
  for (const k of [...new Set([...ev.metrics.values()].map((m) => m.key))])
    out.push(`| ${t(`calc.${k}`)} | ${[...labels, "CURRENT"].map((l) => { const m = ev.metrics.get(`${k}.${l}`); return m ? f.calc(m) : t("table.notShown"); }).join(" | ")} |`);

  const ai = r.interpretation.kind === "ai";
  out.push("", `## ${t(ai ? "report.interpretation" : "report.template")}`, "", r.interpretation.kind === "ai" ? t("report.modelLine", { model: r.interpretation.model, time: f.dateTime(r.interpretation.generatedAt) }) : t("report.templateNote"), "");
  for (const s of SECTIONS) {
    out.push(`### ${t(`section.${s}`)}`, "");
    if (!r.body[s].length) out.push(t(s === "businessOverview" ? "report.notProvided" : "report.nothing"), "");
    else out.push(...r.body[s].map((x) => `- ${mdText(renderTokens(x.text, ev, f))} _[${x.evidenceIds.map((i) => (i === BUSINESS_ID ? t("report.suppliedText") : i)).join(", ")}]_`), "");
  }
  const sources = new Map<string, string>();
  for (const x of r.input.facts) sources.set(`${x.source.document}|${x.source.adapter}`, `- ${mdText(x.source.adapter === "sample" ? t("report.sampleDocument") : x.source.document)} (${t(`origin.${factOrigin(x)}`)}, ${f.dateTime(x.retrievedAt)})${x.source.url ? ` ${x.source.url}` : ""}`);
  out.push(`## ${t("report.sources")}`, "", ...sources.values(), "", `## ${t("report.disclaimerTitle")}`, "", t("common.disclaimer"), "");
  return out.join("\n");
}

export function toJson(r: SavedReport, t: T): string {
  const ev = buildEvidence(r.input, new Date(r.createdAt));
  return JSON.stringify({
    schema: "fundamentaliq.report", schemaVersion: EXPORT_VERSION, id: r.id, createdAt: r.createdAt, language: r.input.locale,
    sample: r.input.company.isSample, ...(r.input.company.isSample ? { sampleNotice: t("common.sampleBadge") } : {}),
    disclaimer: t("common.disclaimer"), company: r.input.company, basis: r.input.basis,
    verifiedData: r.input.facts.map((x) => ({ ...x, origin: factOrigin(x) })),
    calculatedMetrics: [...ev.metrics.values()],
    aiInterpretation: { ...r.interpretation, sections: r.body },
  }, null, 2);
}

export function toCsv(r: SavedReport, f: Formatter, t: T): string {
  const ev = buildEvidence(r.input, new Date(r.createdAt));
  const { company } = r.input;
  const row = (...c: (string | number | null)[]) => c.map((x) => (typeof x === "number" ? String(x) : csvText(x ?? ""))).join(",");
  const lines = [
    row(t("table.type"), t("table.company"), t("table.metric"), t("table.period"), t("table.basis"), t("table.value"), t("table.unit"), t("table.status"), t("table.source"), t("table.retrieved")),
  ];
  const sample = company.isSample ? ` [${t("common.sampleBadge")}]` : "";
  for (const x of r.input.facts)
    lines.push(row(t(`origin.${factOrigin(x)}`), company.name + sample, t(`fact.${x.metric}`), f.period(x.period.label), t(`basis.${x.basis}`), x.value, FACT_METRICS[x.metric].unit === "money" ? x.currency : t(`unitKind.${FACT_METRICS[x.metric].unit}`), t(x.value === null ? "status.unavailable" : "status.ok"), sourceLine(x, f, t), x.retrievedAt));
  for (const m of ev.metrics.values())
    lines.push(row(t("report.calculated"), company.name + sample, t(`calc.${m.key}`), f.period(m.period), t(`basis.${m.basis}`), m.value, CALC_UNIT[m.key] === "money" ? m.currency : t(`unitKind.${CALC_UNIT[m.key]}`), t(`status.${m.status}`), m.inputs.join("; "), r.createdAt));
  for (const s of SECTIONS) for (const x of r.body[s])
    lines.push(row(t(r.interpretation.kind === "ai" ? "report.interpretation" : "report.template"), company.name + sample, t(`section.${s}`), "", t(`basis.${r.input.basis}`), renderTokens(x.text, ev, f), "", "", x.evidenceIds.join("; "), r.createdAt));
  lines.push(row(t("report.disclaimerTitle"), "", "", "", "", t("common.disclaimer"), "", "", "", ""));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
