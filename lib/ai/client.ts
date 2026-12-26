import { AI_ERRORS, ReportSchema, STAGES, type EvidenceInput, type ResearchEvent } from "./schema";
import { z } from "zod";

const EventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("stage"), stage: z.enum(STAGES), status: z.enum(["start", "done"]) }),
  z.object({ type: z.literal("result"), body: ReportSchema, model: z.string(), generatedAt: z.string(), dropped: z.number(), cached: z.boolean() }),
  z.object({ type: z.literal("error"), stage: z.enum(STAGES), code: z.enum(AI_ERRORS) }),
]);

export async function streamResearch(input: EvidenceInput, onEvent: (e: ResearchEvent) => void, signal: AbortSignal): Promise<void> {
  let finished = false;
  const line = (l: string) => {
    if (!l.trim()) return;
    const e = EventSchema.parse(JSON.parse(l));
    if (e.type !== "stage") finished = true;
    onEvent(e);
  };
  try {
    const res = await fetch("/api/research", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input), signal });
    const reader = res.body?.getReader();
    if (!reader) throw new Error("no body");
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      buf += dec.decode(value, { stream: !done });
      const parts = buf.split("\n");
      buf = parts.pop() ?? "";
      parts.forEach(line);
      if (done) break;
    }
    line(buf);
    if (!finished) throw new Error("ended early");
  } catch (e) {
    if (signal.aborted) return;
    void e;
    if (!finished) onEvent({ type: "error", stage: "load", code: "network" });
  }
}
