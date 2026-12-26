import "server-only";
import { ApiError, FinishReason, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { AiError, type Generate } from "./pipeline";
import { ReportSchema, type AiErrorCode } from "./schema";

export const DEFAULT_MODEL = "gemini-3.8-flash";
export const modelId = () => process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
export const hasKey = () => Boolean(process.env.GEMINI_API_KEY?.trim());
/** Used when the main model is overloaded, slow or out of quota. The report names the model that wrote it. */
const FALLBACK_MODEL = "gemini-3.5-flash-lite";
/** Two answers of at most three attempts must fit inside the route's 180 seconds. */
const TIMEOUT_MS = 32_000;
const RETRYABLE: AiErrorCode[] = ["rate_limited", "server_error", "timeout"];

/** Gemini refuses nested length limits as too complex. The pipeline still checks them with the full schema. */
const LIMITS = new Set(["$schema", "minLength", "maxLength", "minItems", "maxItems"]);
const withoutLimits = (node: unknown): unknown =>
  Array.isArray(node) ? node.map(withoutLimits)
  : node && typeof node === "object" ? Object.fromEntries(Object.entries(node).filter(([k]) => !LIMITS.has(k)).map(([k, v]) => [k, withoutLimits(v)]))
  : node;
export const REQUEST_SCHEMA = withoutLimits(z.toJSONSchema(ReportSchema));

function classify(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof ApiError) {
    if (e.status === 429) return new AiError("rate_limited");
    if (e.status === 401 || e.status === 403 || (e.status === 400 && /api[ _]key/i.test(e.message))) return new AiError("invalid_key");
    if (e.status >= 500) return new AiError("server_error");
    return new AiError("bad_request");
  }
  if (e instanceof Error && /abort|timeout/i.test(`${e.name} ${e.message}`)) return new AiError("timeout");
  return new AiError("network");
}

export function geminiGenerate(): Generate | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const ai = new GoogleGenAI({ apiKey });
  // Once the main model has failed, this request stays on the fallback.
  let models = [modelId(), FALLBACK_MODEL, FALLBACK_MODEL];
  return async ({ system, prompt }) => {
    for (let attempt = 0; ; attempt++) {
      const model = models[attempt];
      try {
        const res = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: system,
            responseMimeType: "application/json",
            responseJsonSchema: REQUEST_SCHEMA,
            // The figures are already calculated, so long reasoning only adds waiting time. Older models lack this setting.
            ...(model.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
            abortSignal: AbortSignal.timeout(TIMEOUT_MS),
          },
        });
        const reason = res.candidates?.[0]?.finishReason;
        if (res.promptFeedback?.blockReason || reason === FinishReason.SAFETY || reason === FinishReason.PROHIBITED_CONTENT || reason === FinishReason.BLOCKLIST) throw new AiError("blocked");
        if (reason === FinishReason.MAX_TOKENS) throw new AiError("truncated");
        if (attempt > 0) models = [FALLBACK_MODEL, FALLBACK_MODEL];
        return { text: res.text ?? "", model };
      } catch (e) {
        const err = classify(e);
        if (attempt >= models.length - 1 || !RETRYABLE.includes(err.code)) throw err;
        await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
      }
    }
  };
}
