import { ImportError } from "../candidates";

export type FileKind = "csv" | "xbrl" | "pdf";
const MB = 1024 * 1024;
export const SIZE_LIMIT: Record<FileKind, number> = { csv: 5 * MB, xbrl: 5 * MB, pdf: 15 * MB };

/** Extension and content must agree; the browser's MIME type is not trusted. */
export function checkFile(name: string, size: number, head: Uint8Array): FileKind {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const kind: FileKind | null = ext === "csv" ? "csv" : ext === "xml" || ext === "xbrl" ? "xbrl" : ext === "pdf" ? "pdf" : null;
  if (!kind) throw new ImportError("file_type");
  if (size === 0) throw new ImportError("file_empty");
  if (size > SIZE_LIMIT[kind]) throw new ImportError("file_size", { max: SIZE_LIMIT[kind] / MB });
  const start = new TextDecoder().decode(head.slice(0, 64)).replace(/^\uFEFF/, "").trimStart();
  const ok = kind === "pdf" ? start.startsWith("%PDF-") : kind === "xbrl" ? start.startsWith("<") && !/^<(!doctype\s+html|html)/i.test(start) : !head.includes(0) && !start.startsWith("%PDF-") && !start.startsWith("<");
  if (!ok) throw new ImportError("file_signature");
  return kind;
}
