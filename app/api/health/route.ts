import { connection } from "next/server";
import { hasKey, modelId } from "@/lib/ai/gemini";

export async function GET() {
  await connection();
  return Response.json({ ok: true, ai: { configured: hasKey(), model: modelId() } }, { headers: { "cache-control": "no-store" } });
}
