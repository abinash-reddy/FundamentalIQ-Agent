"use client";
import { cn } from "cn";
import { Check, Circle, KeyRound, LoaderCircle, Sparkles, X } from "lucide-react";
import { useLocale } from "next-intl";
import { startTransition, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Notice } from "@/components/common/ui";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { streamResearch } from "@/lib/ai/client";
import { buildEvidence, buildEvidenceInput, evidenceHash } from "@/lib/ai/evidence";
import { PROMPT_VERSION, STAGES, type AiErrorCode, type EvidenceInput, type Locale, type ReportBody, type SavedReport, type Stage } from "@/lib/ai/schema";
import { buildTemplateReport } from "@/lib/ai/template";
import { getAll, put, StorageError } from "@/lib/db";
import type { Basis, Dataset } from "@/lib/finance/types";
import { useT } from "@/lib/hooks/i18n";
import { usePrefs } from "@/lib/hooks/prefs";
import { ReportView } from "./report-view";

type Health = { configured: boolean; model: string };
export function useHealth() {
  const [health, setHealth] = useState<Health | null>(null);
  useEffect(() => { let on = true; fetch("/api/health").then((r) => r.json()).then((j: { ai: Health }) => { if (on) setHealth(j.ai); }).catch(() => { if (on) setHealth({ configured: false, model: "" }); }); return () => { on = false; }; }, []);
  return health;
}
type Progress = Partial<Record<Stage, "start" | "done" | "error">>;

export function ResearchPanel({ dataset, basis }: { dataset: Dataset; basis: Basis }) {
  const t = useT();
  const locale = useLocale() as Locale;
  const health = useHealth();
  const consent = usePrefs((s) => s.aiConsent);
  const setPrefs = usePrefs((s) => s.set);
  const [progress, setProgress] = useState<Progress>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AiErrorCode | null>(null);
  const [report, setReport] = useState<SavedReport | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const store = async (input: EvidenceInput, body: ReportBody, interpretation: SavedReport["interpretation"], hash: string) => {
    const saved: SavedReport = { id: crypto.randomUUID(), version: 1, createdAt: new Date().toISOString(), hash, input, body, interpretation };
    startTransition(() => setReport(saved));
    try { await put("reports", saved); toast(t("ai.saved")); } catch (e) { toast.error(t(`storage.${e instanceof StorageError ? e.code : "storage_unavailable"}`)); }
  };
  const fallback = async (input: EvidenceInput, reason: AiErrorCode) => store(input, buildTemplateReport(buildEvidence(input), (k, v) => t(k.includes(".") ? k : `tpl.${k}`, v)), { kind: "template", reason }, "");

  const run = async () => {
    setError(null); setProgress({}); setReport(null); setBusy(true);
    // Lets the button show its working state before the report is calculated.
    await new Promise((r) => setTimeout(r));
    const input = buildEvidenceInput(dataset, basis, locale);
    if (!health?.configured) { await fallback(input, "no_key"); setBusy(false); return; }
    const hash = await evidenceHash(input, health.model, PROMPT_VERSION);
    const known = (await getAll("reports").catch(() => [])).find((r) => r.hash === hash && r.interpretation.kind === "ai");
    if (known) { setReport(known); setBusy(false); toast(t("ai.reused")); return; }
    abort.current = new AbortController();
    await streamResearch(input, (e) => {
      if (e.type === "stage") setProgress((p) => ({ ...p, [e.stage]: e.status }));
      else if (e.type === "error") { setProgress((p) => ({ ...p, [e.stage]: "error" })); setError(e.code); void fallback(input, e.code); }
      else void store(input, e.body, { kind: "ai", model: e.model, generatedAt: e.generatedAt, dropped: e.dropped }, hash);
    }, abort.current.signal);
    setBusy(false);
  };

  const stages = busy || error || Object.keys(progress).length > 0;
  return (
    <section className="space-y-5" aria-labelledby="ai-title" id="ai-report">
      <div className="rounded-lg border bg-surface p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl"><h2 id="ai-title" className="text-lg font-semibold">{t("ai.title")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("ai.body")}</p></div>
          <Button size="lg" onClick={run} disabled={busy || !health || (health.configured && !consent)}>{busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}{t(busy ? "ai.running" : health && !health.configured ? "ai.runTemplate" : "ai.run")}</Button>
        </div>
        {health && !health.configured && <div className="mt-4 flex gap-3 border-t pt-4 text-sm"><KeyRound className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /><div><p className="font-medium">{t("ai.connectTitle")}</p><p className="text-muted-foreground">{t("ai.connectBody")}</p></div></div>}
        {health?.configured && <label className="mt-4 flex gap-3 border-t pt-4 text-sm"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" checked={consent} onChange={(e) => setPrefs({ aiConsent: e.target.checked })} /><span>{t("ai.consent")}</span></label>}
        {stages && (
          <ol className="mt-5 grid gap-2 border-t pt-4 sm:grid-cols-3 lg:grid-cols-6" aria-live="polite">
            {STAGES.map((s) => { const st = progress[s]; const I = st === "done" ? Check : st === "error" ? X : st === "start" ? LoaderCircle : Circle; return <li key={s} className={cn("flex items-center gap-2 text-sm", !st && "text-muted-foreground", st === "error" && "text-negative")}><I className={cn("size-4 shrink-0", st === "done" && "text-positive", st === "start" && "animate-spin")} aria-hidden />{t(`stage.${s}`)}<span className="sr-only">{st ? t(`stageState.${st}`) : ""}</span></li>; })}
          </ol>
        )}
      </div>
      {error && <Notice tone="warning" title={t(`aiError.${error}`)} action={<Button variant="outline" onClick={run} disabled={busy}>{t("common.retry")}</Button>}>{t("ai.fallback")}</Notice>}
      {report && <><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{t("report.title")}</h2><Button variant="outline" asChild><Link href={`/reports/${report.id}`}>{t("ai.open")}</Link></Button></div><ReportView report={report} /></>}
    </section>
  );
}
