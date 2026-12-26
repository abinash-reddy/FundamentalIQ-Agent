import { GoogleGenAI } from "@google/genai";
import { expect, it } from "vitest";
import { SAMPLES } from "@/data/samples";
import { buildEvidence, buildEvidenceInput } from "@/lib/ai/evidence";
import { geminiGenerate, modelId } from "@/lib/ai/gemini";
import { runResearch } from "@/lib/ai/pipeline";
import { LOCALES, type ResearchEvent } from "@/lib/ai/schema";
import { verifyReport } from "@/lib/ai/verify";

try { process.loadEnvFile(".env.local"); } catch { /* the key may come from the shell instead */ }
const generate = geminiGenerate();
if (!generate) console.warn("NOT TESTED: GEMINI_API_KEY is not set, so no live Gemini request was made.");
const SCRIPT = { en: /[a-z]{4}/, hi: /[\u0900-\u097F]{3}/, te: /[\u0C00-\u0C7F]{3}/ };

it.skipIf(!generate)("the configured model exists for this key", async () => {
  const model = await new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() }).models.get({ model: modelId() });
  expect(model.name).toContain(modelId());
});

it.skipIf(!generate).each(LOCALES)("live report in %s passes verification", async (locale) => {
  const input = buildEvidenceInput(SAMPLES[0], "consolidated", locale);
  const events: ResearchEvent[] = [];
  await runResearch(JSON.stringify(input), modelId(), generate, (e) => events.push(e));
  const last = events.at(-1);
  if (last?.type !== "result") throw new Error(`No report: ${JSON.stringify(last)}`);
  expect(verifyReport(last.body, buildEvidence(input)).problems).toEqual([]);
  expect(last.body.summary[0].text).toMatch(SCRIPT[locale]);
  process.stdout.write(`${locale}: ${last.model}, ${last.dropped} statements dropped\n`);
});
