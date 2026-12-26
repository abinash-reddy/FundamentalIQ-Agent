import { geminiGenerate, modelId } from "@/lib/ai/gemini";
import { AiError, runResearch } from "@/lib/ai/pipeline";
import type { AiErrorCode, ResearchEvent } from "@/lib/ai/schema";
import { rateLimited, readLimited, sameOrigin } from "@/lib/security/request";

export const maxDuration = 180;

const STATUS: Partial<Record<AiErrorCode, number>> = { forbidden: 403, busy: 429, too_large: 413 };
const fail = (code: AiErrorCode) =>
  new Response(`${JSON.stringify({ type: "error", stage: "load", code } satisfies ResearchEvent)}\n`, { status: STATUS[code] ?? 400, headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("forbidden");
  if (!req.headers.get("content-type")?.startsWith("application/json")) return fail("bad_request");
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (rateLimited(ip)) return fail("busy");
  let raw: string;
  try { raw = await readLimited(req); } catch (e) { return fail(e instanceof AiError ? e.code : "bad_request"); }

  const id = crypto.randomUUID();
  const began = Date.now();
  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      await runResearch(raw, modelId(), geminiGenerate(), (e) => {
        if (e.type === "error") console.warn(JSON.stringify({ id, stage: e.stage, ms: Date.now() - began, code: e.code }));
        if (e.type === "result") console.info(JSON.stringify({ id, stage: "complete", ms: Date.now() - began }));
        if (open) controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      });
      if (open) controller.close();
    },
    cancel() { open = false; },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
