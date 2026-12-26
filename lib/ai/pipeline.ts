import { validateDataset } from "@/lib/finance/validate";
import { buildEvidence, evidenceHash } from "./evidence";
import { buildEvidencePrompt, systemPrompt } from "./prompt";
import { EvidenceInputSchema, PROMPT_VERSION, ReportSchema, type AiErrorCode, type ReportBody, type ResearchEvent, type Stage } from "./schema";
import { describeProblem, tidyCitations, verifyReport } from "./verify";

export class AiError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(code);
  }
}
export type Generate = (args: { system: string; prompt: string }) => Promise<string | { text: string; model: string }>;
type CacheEntry = { body: ReportBody; model: string; generatedAt: string; dropped: number };
const cache = new Map<string, CacheEntry>();
const CACHE_LIMIT = 60;

/** Runs the pipeline and reports each stage as it really happens. */
export async function runResearch(raw: string, model: string, generate: Generate | null, emit: (e: ResearchEvent) => void, now = new Date()): Promise<void> {
  let stage: Stage = "load";
  const start = (s: Stage) => { stage = s; emit({ type: "stage", stage: s, status: "start" }); };
  const done = () => emit({ type: "stage", stage, status: "done" });
  try {
    start("load");
    let json: unknown;
    try { json = JSON.parse(raw); } catch { throw new AiError("bad_request"); }
    const parsed = EvidenceInputSchema.safeParse(json);
    if (!parsed.success) throw new AiError("bad_request");
    const input = parsed.data;
    if (input.facts.some((f) => f.basis !== input.basis || f.id !== `${f.metric}.${f.period.label}.${f.basis}`)) throw new AiError("bad_request");
    done();

    start("validate");
    const issues = validateDataset({ symbol: input.company.symbol, company: input.company, facts: input.facts, updatedAt: "" }, now);
    if (issues.some((i) => i.level === "block")) throw new AiError("blocked_data");
    done();

    start("calculate");
    const evidence = buildEvidence(input, now);
    done();

    start("evidence");
    const hash = await evidenceHash(input, model, PROMPT_VERSION);
    done();

    start("interpret");
    const hit = cache.get(hash);
    if (hit) {
      done(); start("verify"); done();
      emit({ type: "result", ...hit, cached: true });
      return;
    }
    if (!generate) throw new AiError("no_key");
    const ask = async (feedback: string[]) => {
      const reply = await generate({ system: systemPrompt(input.locale), prompt: buildEvidencePrompt(evidence, feedback) });
      const { text, model: writer } = typeof reply === "string" ? { text: reply, model } : reply;
      if (!text.trim()) throw new AiError("empty");
      let body: unknown;
      try { body = JSON.parse(text); } catch { throw new AiError("truncated"); }
      const r = ReportSchema.safeParse(body);
      return r.success ? { ok: true as const, body: tidyCitations(r.data, evidence), writer } : { ok: false as const, errors: r.error.issues.slice(0, 10).map((i) => `${i.path.join(".")}: ${i.message}`) };
    };
    let answer = await ask([]);
    done();

    start("verify");
    let checked = answer.ok ? verifyReport(answer.body, evidence) : null;
    let writer = answer.ok ? answer.writer : model;
    if (!checked || checked.problems.length || !checked.complete) {
      const feedback = !answer.ok ? answer.errors : [...checked!.problems.map(describeProblem), ...(checked!.complete ? [] : ["revenue, profitability, risks and summary must not be empty"])];
      try {
        answer = await ask(feedback);
        const second = answer.ok ? verifyReport(answer.body, evidence) : null;
        if (second?.complete || !checked?.complete) {
          checked = second;
          if (answer.ok) writer = answer.writer;
        }
      } catch (e) {
        // A failed retry must not discard statements from the first answer that already passed.
        if (!checked?.complete) throw e;
      }
    }
    if (!checked?.complete) throw new AiError("unverified");
    done();
    const entry: CacheEntry = { body: checked.clean, model: writer, generatedAt: now.toISOString(), dropped: new Set(checked.problems.map((p) => `${p.section}${p.index}`)).size };
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
    cache.set(hash, entry);
    emit({ type: "result", ...entry, cached: false });
  } catch (e) {
    emit({ type: "error", stage, code: e instanceof AiError ? e.code : "server_error" });
  }
}
