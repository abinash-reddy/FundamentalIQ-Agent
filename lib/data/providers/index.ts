import { getSample } from "@/data/samples";
import type { Dataset } from "@/lib/finance/types";
import { ImportError, type ImportWarning, type ParseResult } from "../candidates";
import { checkFile } from "../parsers/files";
import type { Scale } from "@/lib/finance/types";
import type { WorkerRequest, WorkerResponse } from "@/workers/import.worker";

export type Capability = "income" | "balance" | "cashflow" | "bank" | "price";
export type ProviderInput = { file?: File; symbol?: string; scale: Scale; fyEndMonth: number };
export type ProviderResult =
  | { status: "data" | "partial"; parsed?: ParseResult; dataset?: Dataset; warnings: ImportWarning[] }
  | { status: "unavailable"; reason: string; params?: Record<string, string | number>; warnings: ImportWarning[] };

export interface FinancialDataProvider {
  id: "xbrl" | "csv" | "pdf" | "manual" | "unofficial" | "sample";
  tier: "official-file" | "user-entered" | "unofficial" | "sample";
  capabilities: Capability[];
  isAvailable(): Promise<{ ok: boolean; reason?: string }>;
  load(input: ProviderInput): Promise<ProviderResult>;
}

const isResponse = (d: Partial<WorkerResponse>): d is WorkerResponse => typeof d?.ok === "boolean";
const PARSE_TIMEOUT_MS = 45_000;

/** Parsing happens on the device in a worker; a stuck file is stopped by ending the worker. */
export async function parseInWorker(file: File, scale: Scale, fyEndMonth: number): Promise<ParseResult> {
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const kind = checkFile(file.name, file.size, head);
  const bytes = await file.arrayBuffer();
  const worker = new Worker(new URL("../../../workers/import.worker.ts", import.meta.url), { type: "module" });
  try {
    return await new Promise<ParseResult>((resolve, reject) => {
      const timer = setTimeout(() => reject(new ImportError("timeout")), PARSE_TIMEOUT_MS);
      worker.onmessage = (e: MessageEvent<Partial<WorkerResponse>>) => {
        // pdf.js posts its own handshake from inside a worker; only our answers carry `ok`.
        if (!isResponse(e.data)) return;
        clearTimeout(timer);
        if (e.data.ok) resolve(e.data.result);
        else reject(new ImportError(e.data.code as ImportError["code"], e.data.params));
      };
      worker.onerror = () => { clearTimeout(timer); reject(new ImportError(kind === "pdf" ? "pdf_invalid" : "csv_invalid", { line: 0 })); };
      worker.postMessage({ kind, bytes, scale, fyEndMonth } satisfies WorkerRequest, [bytes]);
    });
  } finally {
    worker.terminate();
  }
}

const fileProvider = (id: "xbrl" | "csv" | "pdf", capabilities: Capability[]): FinancialDataProvider => ({
  id, tier: "official-file", capabilities,
  isAvailable: async () => ({ ok: typeof Worker !== "undefined", reason: "no_worker" }),
  load: async ({ file, scale, fyEndMonth }) => {
    if (!file) return { status: "unavailable", reason: "file_empty", warnings: [] };
    try {
      const parsed = await parseInWorker(file, scale, fyEndMonth);
      return { status: parsed.unknown.length || parsed.candidates.some((c) => c.error) ? "partial" : "data", parsed, warnings: parsed.warnings };
    } catch (e) {
      if (e instanceof ImportError) return { status: "unavailable", reason: e.code, params: e.params, warnings: [] };
      throw e;
    }
  },
});

const all: Capability[] = ["income", "balance", "cashflow", "bank"];
export const PROVIDERS: FinancialDataProvider[] = [
  fileProvider("xbrl", all),
  fileProvider("csv", all),
  fileProvider("pdf", ["income", "balance", "cashflow"]),
  { id: "manual", tier: "user-entered", capabilities: [...all, "price"], isAvailable: async () => ({ ok: true }), load: async () => ({ status: "unavailable", reason: "manual_form", warnings: [] }) },
  {
    // No free market-data source reviewed so far permits automated use, so none is bundled. See docs/DECISIONS.md.
    id: "unofficial", tier: "unofficial", capabilities: ["price"],
    isAvailable: async () => ({ ok: false, reason: "terms" }),
    load: async () => ({ status: "unavailable", reason: "terms", warnings: [] }),
  },
  {
    id: "sample", tier: "sample", capabilities: [...all, "price"], isAvailable: async () => ({ ok: true }),
    load: async ({ symbol }) => {
      const dataset = symbol ? getSample(symbol) : undefined;
      return dataset ? { status: "data", dataset, warnings: [] } : { status: "unavailable", reason: "not_found", warnings: [] };
    },
  },
];
