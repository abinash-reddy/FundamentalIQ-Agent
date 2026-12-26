"use client";
import { cn } from "cn";
import { ArrowLeft, Check, Download, FileUp, Keyboard } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { companyHref } from "@/components/common/company-search";
import { Field, Input, Notice, PageHeader, PageSkeleton, Select } from "@/components/common/ui";
import { download } from "@/components/report/export-buttons";
import { Button } from "@/components/ui/button";
import { CompanyHead, FILING_URL, IssueList, StorageNotice } from "@/components/workspace/context";
import { Link, useRouter } from "@/i18n/navigation";
import { candidatesToFacts, type Candidate, type ParseResult } from "@/lib/data/candidates";
import { parseNumber } from "@/lib/data/parsers/labels";
import { templateCsv, TEMPLATES } from "@/lib/data/parsers/csv";
import { PROVIDERS } from "@/lib/data/providers";
import { put, StorageError } from "@/lib/db";
import { pricePeriod } from "@/lib/finance/period";
import { FACT_METRICS, METRIC_KEYS, SCALES, type Basis, type Dataset, type Fact, type MetricKey, type Scale } from "@/lib/finance/types";
import { mergeFacts, validateDataset } from "@/lib/finance/validate";
import { useCompany, type CompanyRow } from "@/lib/hooks/data";
import { useFormat, useT } from "@/lib/hooks/i18n";

const MANUAL = (bank: boolean) => TEMPLATES[bank ? "bank" : "annual"].metrics;
type Method = "file" | "manual" | "price";

export function ImportPage({ symbol }: { symbol: string }) {
  const { company, loading, error, retry } = useCompany(symbol);
  const t = useT();
  if (loading) return <PageSkeleton />;
  if (error) return <StorageNotice code={error} retry={retry} />;
  if (!company || company.isSample) return <Notice tone="warning" title={t(company ? "import.sampleTitle" : "empty.unknownTitle")} action={<Button asChild variant="outline"><Link href="/companies">{t("nav.companies")}</Link></Button>}>{t(company ? "import.sampleBody" : "empty.unknownBody")}</Notice>;
  return <Wizard company={company} />;
}

function Wizard({ company }: { company: CompanyRow }) {
  const t = useT();
  const f = useFormat();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const bank = company.profile === "bank" || company.profile === "nbfc";
  const [method, setMethod] = useState<Method>("file");
  const [basis, setBasis] = useState<Basis>("consolidated");
  const [scale, setScale] = useState<Scale>("crore");
  const [currency, setCurrency] = useState(company.currency);
  const [fyEnd, setFyEnd] = useState(3);
  const [audited, setAudited] = useState<"yes" | "no" | "unknown">("unknown");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [fail, setFail] = useState<{ code: string; params?: Record<string, string | number> } | null>(null);
  const [parsed, setParsed] = useState<(ParseResult & { document: string }) | null>(null);
  const [list, setList] = useState<Candidate[]>([]);
  const [year, setYear] = useState("FY2026");
  const [manual, setManual] = useState<Partial<Record<MetricKey, string>>>({});
  const [price, setPrice] = useState({ value: "", date: "" });
  const [about, setAbout] = useState(company.description ?? "");

  const open = async (file: File) => {
    setBusy(true); setFail(null); setParsed(null);
    const ext = file.name.toLowerCase().split(".").pop();
    const provider = PROVIDERS.find((p) => p.id === (ext === "pdf" ? "pdf" : ext === "csv" ? "csv" : "xbrl"))!;
    const res = await provider.load({ file, scale, fyEndMonth: fyEnd });
    setBusy(false);
    if (res.status === "unavailable") { setFail({ code: res.reason, params: res.params }); return; }
    if (!res.parsed) return;
    if (res.parsed.detected.basis) setBasis(res.parsed.detected.basis);
    if (res.parsed.detected.currency) setCurrency(res.parsed.detected.currency);
    if (res.parsed.detected.audited !== undefined) setAudited(res.parsed.detected.audited ? "yes" : "no");
    setParsed({ ...res.parsed, document: file.name.slice(0, 200) });
    setList(res.parsed.candidates);
  };
  const reviewManual = () => {
    const rows: Candidate[] = MANUAL(bank).flatMap((m): Candidate[] => { const raw = manual[m]?.trim(); if (!raw) return []; const v = parseNumber(raw); return [{ key: m, metric: m, rowLabel: t(`fact.${m}`), period: year, value: v ?? null, scale, confirmed: true, ...(v === undefined ? { error: "not_a_number" } : {}) }]; });
    if (!rows.length) { setFail({ code: "file_empty" }); return; }
    setFail(null);
    setParsed({ adapter: "manual", candidates: rows, unknown: [], warnings: [], detected: {}, document: t("import.manualDocument") });
    setList(rows);
  };

  const facts = useMemo<Fact[]>(() => (parsed ? candidatesToFacts(list, { basis, currency, audited: audited === "unknown" ? null : audited === "yes", fyEndMonth: fyEnd, adapter: parsed.adapter, document: parsed.document }) : []), [parsed, list, basis, currency, audited, fyEnd]);
  const next = useMemo<{ ds: Dataset; restated: number }>(() => {
    const m = mergeFacts(company.dataset?.facts ?? [], facts);
    return { restated: m.restated, ds: { symbol: company.symbol, facts: m.facts, updatedAt: new Date().toISOString(), company: { symbol: company.symbol, name: company.name, exchange: company.exchange, isin: company.isin, sector: company.sector, profile: company.profile, isSample: false, currency, ...(about.trim() ? { description: about.trim() } : {}) } } };
  }, [company, facts, currency, about]);
  const issues = useMemo(() => (facts.length ? validateDataset(next.ds) : []), [facts, next]);
  const blocked = issues.some((i) => i.level === "block");
  const waiting = parsed?.adapter === "pdf" ? list.filter((c) => !c.confirmed).length : 0;
  const errors = list.filter((c) => c.error);

  const save = async (ds: Dataset) => {
    try { await put("datasets", ds); toast.success(t("import.saved", { name: company.name })); router.push(companyHref(company.symbol)); }
    catch (e) { setFail({ code: e instanceof StorageError ? e.code : "storage_unavailable" }); }
  };
  const savePrice = () => {
    const v = parseNumber(price.value);
    const today = new Date().toISOString().slice(0, 10);
    if (typeof v !== "number" || v <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(price.date) || price.date > today) { setFail({ code: "price_invalid" }); return; }
    const now = new Date().toISOString();
    const add = (["consolidated", "standalone"] as const).map((b): Fact => ({ id: `sharePrice.D${price.date}.${b}`, metric: "sharePrice", value: v, period: pricePeriod(price.date), basis: b, audited: null, currency, reportedScale: "units", source: { adapter: "price", document: t("import.priceDocument") }, retrievedAt: now }));
    void save({ ...next.ds, facts: mergeFacts(company.dataset?.facts ?? [], add).facts });
  };
  const patch = (key: string, p: Partial<Candidate>) => setList((l) => l.map((c) => (c.key === key ? { ...c, ...p } : c)));
  const mapRow = (label: string, metric: MetricKey | "") => setList((l) => l.map((c) => (c.rowLabel === label ? { ...c, metric: metric || null, error: c.error === "not_a_number" || c.error === "unknown_period" ? c.error : metric ? undefined : "unknown_metric" } : c)));
  const n = (k: MetricKey) => parseNumber(manual[k] ?? "");
  const [a, l, e, nci] = [n("totalAssets"), n("totalLiabilities"), n("equityOwners"), n("nonControllingInterest")];
  const gap = typeof a === "number" && typeof l === "number" && typeof e === "number" ? a - l - e - (nci ?? 0) : null;
  const failText = fail && (fail.code.startsWith("storage_") ? t(`storage.${fail.code}`) : t(`importError.${fail.code}`, fail.params));

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild className="-ml-3"><Link href={companyHref(company.symbol)}><ArrowLeft aria-hidden />{t("import.back")}</Link></Button>
      <PageHeader title={t("nav.import")} intro={t("import.intro")} /><CompanyHead company={company} level={2} />
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("import.method")}>
        {(["file", "manual", "price"] as const).map((m) => <Button key={m} variant={method === m ? "default" : "outline"} aria-pressed={method === m} onClick={() => { setMethod(m); setParsed(null); setFail(null); }}>{m === "file" ? <FileUp aria-hidden /> : <Keyboard aria-hidden />}{t(`import.${m}`)}</Button>)}
      </div>
      {method !== "price" && (
        <fieldset className="grid gap-4 rounded-lg border bg-surface p-5 sm:grid-cols-2 lg:grid-cols-5"><legend className="sr-only">{t("import.settings")}</legend>
          <Field label={t("controls.basis")}>{(p) => <Select {...p} value={basis} onChange={(x) => setBasis(x.target.value as Basis)}><option value="consolidated">{t("basis.consolidated")}</option><option value="standalone">{t("basis.standalone")}</option></Select>}</Field>
          <Field label={t("import.scale")} hint={t("import.scaleHint")}>{(p) => <Select {...p} value={scale} disabled={Boolean(parsed)} onChange={(x) => setScale(x.target.value as Scale)}>{SCALES.map((s) => <option key={s} value={s}>{t(`unit.${s}`)}</option>)}</Select>}</Field>
          <Field label={t("import.currency")}>{(p) => <Select {...p} value={currency} onChange={(x) => setCurrency(x.target.value)}>{["INR", "USD", "EUR", "GBP"].map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          <Field label={t("import.yearEnd")}>{(p) => <Select {...p} value={fyEnd} disabled={Boolean(parsed)} onChange={(x) => setFyEnd(Number(x.target.value))}>{[3, 6, 9, 12].map((m) => <option key={m} value={m}>{t(`month.m${m}`)}</option>)}</Select>}</Field>
          <Field label={t("import.audited")}>{(p) => <Select {...p} value={audited} onChange={(x) => setAudited(x.target.value as typeof audited)}>{(["unknown", "yes", "no"] as const).map((v) => <option key={v} value={v}>{t(`import.audited_${v}`)}</option>)}</Select>}</Field>
        </fieldset>
      )}
      {fail && <Notice tone="negative" title={t("import.failed")}>{failText}</Notice>}

      {method === "file" && !parsed && (
        <>
          <div onDragOver={(x) => { x.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(x) => { x.preventDefault(); setDrag(false); const file = x.dataTransfer.files[0]; if (file) void open(file); }}
            className={cn("flex flex-col items-center gap-3 rounded-lg border-2 border-dashed p-8 text-center transition-[background-color,border-color,transform] duration-200 md:p-12", drag && "scale-[1.01] border-brand-text bg-background-2")}>
            <FileUp className={cn("size-8 text-brand-text transition-transform duration-200", drag && "-translate-y-1")} strokeWidth={1.5} aria-hidden />
            <p className="font-medium">{t(drag ? "import.release" : "import.drop")}</p><p className="max-w-lg text-sm text-muted-foreground">{t("import.types")}</p>
            <Button size="lg" onClick={() => input.current?.click()} disabled={busy}>{t(busy ? "import.reading" : "import.choose")}</Button>
            <input ref={input} type="file" accept=".xml,.xbrl,.csv,.pdf" className="hidden" aria-label={t("import.choose")} data-testid="file" onChange={(x) => { const file = x.target.files?.[0]; if (file) void open(file); x.target.value = ""; }} />
            <p className="text-xs text-muted-foreground">{t("import.private")}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Notice title={t("import.templates")}><p>{t("import.templatesBody")}</p><div className="mt-3 flex flex-wrap gap-2">{(["annual", "quarterly", "bank"] as const).map((k) => <Button key={k} variant="outline" size="sm" onClick={() => download(`fundamentaliq-${k}.csv`, "text/csv", templateCsv(k))}><Download aria-hidden />{t(`import.t_${k}`)}</Button>)}</div></Notice>
            <Notice title={t("import.whereTitle")}><p>{t("import.whereBody")}</p><a href={FILING_URL} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center text-brand-text underline underline-offset-4">{t("noData.filings")}</a></Notice>
          </div>
        </>
      )}

      {method === "manual" && !parsed && (
        <form className="space-y-5 rounded-lg border bg-surface p-5" onSubmit={(x) => { x.preventDefault(); reviewManual(); }}>
          <div className="max-w-48"><Field label={t("table.period")}>{(p) => <Select {...p} value={year} onChange={(x) => setYear(x.target.value)}>{Array.from({ length: 10 }, (_, i) => `FY${new Date().getFullYear() + 1 - i}`).map((y) => <option key={y}>{y}</option>)}</Select>}</Field></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{MANUAL(bank).map((m) => { const bad = parseNumber(manual[m] ?? "") === undefined; const u = FACT_METRICS[m].unit; return <Field key={m} label={t(`fact.${m}`)} hint={u === "percent" ? "%" : u === "perShare" ? t("unitKind.perShare") : t(`unit.${scale}`)} error={bad ? t("import.e_not_a_number") : undefined}>{(p) => <Input {...p} inputMode="decimal" className="num" value={manual[m] ?? ""} onChange={(x) => setManual({ ...manual, [m]: x.target.value })} />}</Field>; })}</div>
          <p role="status" className={cn("text-sm", gap !== null && Math.abs(gap) > Math.abs(a as number) * 0.005 ? "text-warning" : "text-muted-foreground")}>{gap === null ? t("import.balanceWait") : Math.abs(gap) <= Math.abs(a as number) * 0.005 ? t("import.balanceOk") : t("import.balanceOff", { value: f.num(gap, 2, 0) })}</p>
          <Button type="submit" size="lg">{t("import.review")}</Button>
        </form>
      )}
      {method === "price" && (
        <form className="grid max-w-xl items-start gap-4 rounded-lg border bg-surface p-5 sm:grid-cols-2" onSubmit={(x) => { x.preventDefault(); savePrice(); }}>
          <p className="text-sm text-muted-foreground sm:col-span-2">{t("import.priceBody")}</p>
          <Field label={t("fact.sharePrice")} hint={currency}>{(p) => <Input {...p} inputMode="decimal" value={price.value} onChange={(x) => setPrice({ ...price, value: x.target.value })} />}</Field>
          <Field label={t("import.priceDate")}>{(p) => <Input {...p} type="date" value={price.date} onChange={(x) => setPrice({ ...price, date: x.target.value })} />}</Field>
          <Button type="submit" size="lg">{t("import.savePrice")}</Button>
        </form>
      )}

      {parsed && (
        <section className="space-y-5" aria-labelledby="rev">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="rev" className="text-xl font-semibold">{t("import.reviewTitle")}</h2><p className="text-sm break-all text-muted-foreground">{parsed.document}{parsed.detected.format ? ` · ${t(`profile.${parsed.detected.format}`)}` : ""}</p></div><Button variant="outline" onClick={() => { setParsed(null); setList([]); }}>{t("import.startOver")}</Button></div>
          {parsed.warnings.length > 0 && <Notice tone="warning" title={t("issues.title")}><ul className="space-y-1">{parsed.warnings.map((w, i) => <li key={i}>{t(`importWarn.${w.code}`, w.params)}</li>)}</ul></Notice>}
          {errors.length > 0 && <Notice tone="warning" title={t("import.rowErrors", { count: errors.length })}><ul className="max-h-40 space-y-1 overflow-y-auto">{errors.slice(0, 30).map((c) => <li key={c.key}>{c.line ? `${t("import.line", { line: c.line })}: ` : ""}{c.rowLabel} – {t(`import.e_${c.error}`)}</li>)}</ul></Notice>}
          {parsed.unknown.length > 0 && <details className="rounded-lg border bg-surface p-4 text-sm"><summary className="min-h-6">{t("import.unknown", { count: parsed.unknown.length })}</summary><p className="num mt-2 max-h-40 overflow-y-auto text-xs break-words text-muted-foreground">{parsed.unknown.join(", ")}</p></details>}
          {parsed.adapter === "pdf" && <div className="flex flex-wrap items-center gap-3 text-sm" role="status"><span>{t("import.confirmCount", { done: list.length - waiting, total: list.length })}</span></div>}
          <div className="max-h-[36rem] overflow-auto rounded-lg border bg-surface" tabIndex={0} role="region" aria-label={t("import.reviewTitle")}>
            <table className="w-full min-w-[44rem] text-sm">
              <thead className="sticky top-0 z-10 bg-background-2 text-left text-xs text-muted-foreground"><tr>{["import.found", "table.metric", "table.period", "table.value", "table.source", "import.use"].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-normal">{t(h)}</th>)}</tr></thead>
              <tbody>{list.map((c) => (
                <tr key={c.key} className={cn("border-t", c.error && "bg-background-2")}>
                  <td className="max-w-52 px-3 py-2 break-words">{c.rowLabel}</td>
                  <td className="px-3 py-2"><Select aria-label={`${t("table.metric")}: ${c.rowLabel}`} value={c.metric ?? ""} onChange={(x) => mapRow(c.rowLabel, x.target.value as MetricKey | "")} className="w-44"><option value="">{t("import.ignore")}</option>{METRIC_KEYS.map((m) => <option key={m} value={m}>{t(`fact.${m}`)}</option>)}</Select></td>
                  <td className="px-3 py-2">{parsed.adapter === "pdf" ? <Input aria-label={`${t("table.period")}: ${c.rowLabel}`} defaultValue={c.period ?? ""} placeholder="FY2026" className="w-28" onChange={(x) => { const v = x.target.value.trim().toUpperCase(); const ok = /^(Q[1-4]|H1)?FY\d{4}$/.test(v); patch(c.key, { period: ok ? v : null, error: ok ? undefined : "unknown_period", confirmed: false }); }} /> : c.period ? f.period(c.period) : "?"}</td>
                  <td className="num px-3 py-2 text-right whitespace-nowrap">{c.value === null ? t("status.unavailable") : f.num(c.value, 4, 0)}<span className="block font-sans text-xs text-muted-foreground">{c.metric && !["money", "count"].includes(FACT_METRICS[c.metric].unit) ? t(`unitKind.${FACT_METRICS[c.metric].unit}`) : t(`unit.${c.scale}`)}</span></td>
                  <td className="max-w-60 px-3 py-2 text-xs break-words text-muted-foreground">{c.page ? `${t("report.page", { page: c.page })}: ` : ""}{c.locator}</td>
                  <td className="px-3 py-2"><label className="flex min-h-11 min-w-11 items-center justify-center"><input type="checkbox" className="size-5 accent-[var(--brand)]" checked={c.confirmed && !c.error} disabled={Boolean(c.error) || !c.metric} onChange={(x) => patch(c.key, { confirmed: x.target.checked })} aria-label={`${t("import.use")}: ${c.rowLabel} ${c.period ?? ""}`} /></label></td>
                </tr>))}</tbody>
            </table>
          </div>
          {facts.length > 0 && <Notice tone={blocked ? "negative" : issues.some((i) => i.level === "warning") ? "warning" : "info"} title={t(blocked ? "import.blocked" : "import.checks")}><IssueList issues={issues} />{issues.length === 0 && t("import.noChecks")}{next.restated > 0 && <p className="mt-2">{t("import.restated", { count: next.restated })}</p>}</Notice>}
          <Field label={t("import.about")} hint={t("import.aboutHint")}>{(p) => <textarea {...p} value={about} onChange={(x) => setAbout(x.target.value)} maxLength={1500} rows={3} className="w-full rounded-md border bg-surface p-3 text-sm" />}</Field>
          <Button size="lg" disabled={!facts.length || blocked} onClick={() => save(next.ds)}><Check aria-hidden />{t("import.save", { count: facts.length })}</Button>
        </section>
      )}
    </div>
  );
}
