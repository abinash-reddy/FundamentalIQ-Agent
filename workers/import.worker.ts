import { ImportError, type ParseResult } from "@/lib/data/candidates";
import { parseCsv } from "@/lib/data/parsers/csv";
import { parsePdf } from "@/lib/data/parsers/pdf";
import { parseXbrl } from "@/lib/data/parsers/xbrl";
import type { FileKind } from "@/lib/data/parsers/files";
import type { Scale } from "@/lib/finance/types";

export type WorkerRequest = { kind: FileKind; bytes: ArrayBuffer; scale: Scale; fyEndMonth: number };
export type WorkerResponse = { ok: true; result: ParseResult } | { ok: false; code: string; params: Record<string, string | number> };

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const { kind, bytes, scale, fyEndMonth } = e.data;
  let res: WorkerResponse;
  try {
    const text = () => new TextDecoder().decode(bytes);
    const result = kind === "csv" ? parseCsv(text(), { scale, fyEndMonth }) : kind === "xbrl" ? parseXbrl(text(), { fyEndMonth }) : await parsePdf(new Uint8Array(bytes), { scale });
    res = { ok: true, result };
  } catch (err) {
    res = err instanceof ImportError ? { ok: false, code: err.code, params: err.params } : { ok: false, code: kind === "pdf" ? "pdf_invalid" : kind === "xbrl" ? "xml_invalid" : "csv_invalid", params: { line: 0 } };
  }
  self.postMessage(res);
};
