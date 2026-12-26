import "server-only";
import { ApiError, FinishReason, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AiError, type Generate } from "./pipeline";
import { ReportSchema } from "./schema";

export const DEFAULT_MODEL = "gemini-3.8-flash";
export const modelId = () => process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
export const hasKey = () => Boolean(process.env.GEMINI_API_KEY?.trim());
const TIMEOUT_MS = 50_000;
const MAX_RETRIES = 2;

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
  return async ({ system, prompt }) => {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await ai.models.generateContent({
          model: modelId(),
          contents: prompt,
          config: {
            systemInstruction: system,
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(ReportSchema),
            abortSignal: AbortSignal.timeout(TIMEOUT_MS),
          },
        });
        const reason = res.candidates?.[0]?.finishReason;
        if (res.promptFeedback?.blockReason || reason === FinishReason.SAFETY || reason === FinishReason.PROHIBITED_CONTENT || reason === FinishReason.BLOCKLIST) throw new AiError("blocked");
        if (reason === FinishReason.MAX_TOKENS) throw new AiError("truncated");
        return res.text ?? "";
      } catch (e) {
        const err = classify(e);
        if (attempt >= MAX_RETRIES || (err.code !== "rate_limited" && err.code !== "server_error")) throw err;
        await new Promise((r) => setTimeout(r, 800 * 2 ** attempt + Math.random() * 400));
      }
    }
  };
}
