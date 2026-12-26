import { AiError } from "@/lib/ai/pipeline";

export const MAX_BODY = 200 * 1024;
const WINDOW_MS = 60_000;
const LIMIT = 8;
const hits = new Map<string, number[]>();

/** Best effort only: memory is per server instance. */
export function rateLimited(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.size > 5000) hits.clear();
  if (recent.length >= LIMIT) { hits.set(key, recent); return true; }
  hits.set(key, [...recent, now]);
  return false;
}

export function sameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host")); } catch { return false; }
}

/** Counts bytes while reading, so a false Content-Length cannot get past the limit. */
export async function readLimited(req: Request, max = MAX_BODY): Promise<string> {
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new AiError("too_large");
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); throw new AiError("too_large"); }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}
