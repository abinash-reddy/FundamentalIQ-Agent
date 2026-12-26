"use client";
import { Plus, Upload } from "lucide-react";
import Papa from "papaparse";
import { useMemo, useRef, useState, ViewTransition } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { companyHref, StatusTag } from "@/components/common/company-search";
import { Field, Input, Notice, PageHeader, SampleBadge, Select } from "@/components/common/ui";
import { Button } from "@/components/ui/button";
import { StorageNotice } from "@/components/workspace/context";
import { EXAMPLE_SYMBOLS } from "@/data/directory/companies";
import { Link, useRouter } from "@/i18n/navigation";
import { searchCompanies } from "@/lib/data/search";
import { put, StorageError } from "@/lib/db";
import { CompanySchema, PROFILES, type Company, type Profile } from "@/lib/finance/types";
import { useCompanies, type CompanyRow } from "@/lib/hooks/data";
import { useT } from "@/lib/hooks/i18n";

function Row({ c }: { c: CompanyRow }) {
  return (
    <li><Link href={companyHref(c.symbol)} className="flex min-h-16 items-center justify-between gap-4 px-1 py-3 hover:bg-background-2">
      <ViewTransition name={`company-${c.symbol.replace(/[^A-Z0-9]/g, "_")}`} share="company-head" default="none"><span className="min-w-0"><span className="block font-medium">{c.name}</span><span className="num block text-xs text-muted-foreground">{c.symbol} · {c.exchange}{c.isin ? ` · ${c.isin}` : ""}</span></span></ViewTransition>
      <StatusTag status={c.status} sample={c.isSample} /></Link></li>
  );
}
const newCompany = (o: { symbol: string; name: string; exchange: string; isin?: string; sector: string; profile: string }) =>
  CompanySchema.safeParse({ ...o, symbol: o.symbol.trim().toUpperCase(), name: o.name.trim(), isin: o.isin?.trim().toUpperCase() || null, isSample: false, currency: "INR" });
const blank = (company: Company) => ({ symbol: company.symbol, company, facts: [], updatedAt: new Date().toISOString() });

export function CompaniesPage() {
  const t = useT();
  const router = useRouter();
  const { real, samples, error, retry } = useCompanies();
  const [q, setQ] = useState("");
  const [sector, setSector] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ symbol: "", name: "", exchange: "NSE", isin: "", sector: "", profile: "general" as Profile });
  const [bad, setBad] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const sectors = useMemo(() => [...new Set(real.map((c) => c.sector).filter(Boolean))].sort(), [real]);
  const filter = (l: CompanyRow[]) => { const s = q.trim() ? searchCompanies(l, q, 50) : l; return sector ? s.filter((c) => c.sector === sector) : s; };
  const found = filter(real), foundSamples = filter(samples);
  const failed = (e: unknown) => toast.error(t(`storage.${e instanceof StorageError ? e.code : "storage_unavailable"}`));

  const add = async () => {
    const p = newCompany(form);
    const taken = real.some((c) => c.symbol === form.symbol.trim().toUpperCase()) || form.symbol.trim().toUpperCase().startsWith("DEMO-");
    if (!p.success || taken) { setBad([...(p.success ? [] : p.error.issues.map((i) => String(i.path[0]))), ...(taken ? ["taken"] : [])]); return; }
    try { await put("datasets", blank(p.data)); router.push(`${companyHref(p.data.symbol)}/import`); } catch (e) { failed(e); }
  };
  const importDirectory = async (f: File) => {
    if (f.size > 1024 * 1024) { toast.error(t("importError.file_size", { max: 1 })); return; }
    const rows = z.array(z.record(z.string(), z.string().optional())).max(3000).safeParse(Papa.parse<Record<string, string>>(await f.text(), { header: true, skipEmptyLines: true }).data);
    let ok = 0, skipped = 0;
    try {
      for (const r of rows.success ? rows.data : []) {
        const p = newCompany({ symbol: r.symbol ?? "", name: r.name ?? "", exchange: r.exchange ?? "", isin: r.isin, sector: r.sector ?? "", profile: r.profile || "general" });
        if (!p.success || p.data.symbol.startsWith("DEMO-") || real.some((c) => c.symbol === p.data.symbol)) { skipped++; continue; }
        await put("datasets", blank(p.data)); ok++;
      }
      toast(t("companies.imported", { ok, skipped }));
    } catch (e) { failed(e); }
  };
  const err = (k: string) => (bad.includes(k) ? t("companies.invalid") : undefined);
  return (
    <div className="space-y-7">
      <PageHeader title={t("nav.companies")} intro={t("page.companies")}>
        <Button variant="outline" onClick={() => file.current?.click()}><Upload aria-hidden />{t("companies.importList")}</Button>
        <Button onClick={() => setAdding(!adding)} aria-expanded={adding}><Plus aria-hidden />{t("companies.add")}</Button>
        <input ref={file} type="file" accept=".csv" className="hidden" aria-label={t("companies.importList")} onChange={(e) => { const f = e.target.files?.[0]; if (f) void importDirectory(f); e.target.value = ""; }} />
      </PageHeader>
      {error && <StorageNotice code={error} retry={retry} />}
      {adding && (
        <form className="grid gap-4 rounded-lg border bg-surface p-5 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => { e.preventDefault(); void add(); }}>
          <Field label={t("companies.name")} error={err("name")}>{(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} />}</Field>
          <Field label={t("companies.symbol")} error={bad.includes("taken") ? t("companies.taken") : err("symbol")}>{(p) => <Input {...p} value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} maxLength={24} />}</Field>
          <Field label={t("companies.exchange")}>{(p) => <Input {...p} value={form.exchange} onChange={(e) => setForm({ ...form, exchange: e.target.value })} maxLength={20} />}</Field>
          <Field label={t("companies.isin")} hint={t("companies.optional")} error={err("isin")}>{(p) => <Input {...p} value={form.isin} onChange={(e) => setForm({ ...form, isin: e.target.value })} maxLength={12} />}</Field>
          <Field label={t("companies.sector")} hint={t("companies.optional")}>{(p) => <Input {...p} value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} maxLength={60} />}</Field>
          <Field label={t("companies.profile")} hint={t("companies.profileHint")}>{(p) => <Select {...p} value={form.profile} onChange={(e) => setForm({ ...form, profile: e.target.value as Profile })}>{PROFILES.map((x) => <option key={x} value={x}>{t(`profile.${x}`)}</option>)}</Select>}</Field>
          <div className="sm:col-span-2 lg:col-span-3"><Button type="submit">{t("companies.save")}</Button></div>
        </form>
      )}
      <div className="grid gap-3 sm:grid-cols-[1fr_16rem]"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search.placeholder")} aria-label={t("search.label")} /><Select value={sector} onChange={(e) => setSector(e.target.value)} aria-label={t("companies.sector")}><option value="">{t("companies.allSectors")}</option>{sectors.map((s) => <option key={s}>{s}</option>)}</Select></div>
      <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted-foreground">{t("search.examples")}</span>{EXAMPLE_SYMBOLS.map((s) => { const c = real.find((r) => r.symbol === s); return c && <Button key={s} size="sm" variant="secondary" asChild><Link href={companyHref(s)}>{c.name}</Link></Button>; })}</div>
      <section aria-labelledby="real"><h2 id="real" className="text-lg font-semibold">{t("companies.listed")}</h2><p className="text-sm text-muted-foreground">{t("companies.identityOnly")}</p>{found.length ? <ul className="mt-3 divide-y border-y">{found.map((c) => <Row key={c.symbol} c={c} />)}</ul> : <p className="mt-4 text-sm text-muted-foreground">{t("search.none")}</p>}</section>
      {foundSamples.length > 0 && !sector && <section aria-labelledby="fict"><div className="flex flex-wrap items-center gap-3"><h2 id="fict" className="text-lg font-semibold">{t("companies.samples")}</h2><SampleBadge /></div><p className="text-sm text-muted-foreground">{t("common.sampleNote")}</p><ul className="mt-3 divide-y border-y">{foundSamples.map((c) => <Row key={c.symbol} c={c} />)}</ul></section>}
      <Notice title={t("companies.csvTitle")}>{t("companies.csvBody")} <code className="num text-xs">symbol,name,exchange,isin,sector,profile</code></Notice>
    </div>
  );
}
