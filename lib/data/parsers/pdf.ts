import type { Scale } from "@/lib/finance/types";
import { ImportError, type Candidate, type ParseResult } from "../candidates";
import { matchLineStart, parseNumber } from "./labels";

export const MAX_PAGES = 600;
export type PdfItem = { str: string; x: number; y: number; width: number };

/** Rebuilds visual lines from positioned text. Items on one baseline belong to one row. */
export function itemsToLines(items: PdfItem[]): string[][] {
  const rows: { y: number; items: PdfItem[] }[] = [];
  for (const it of items.filter((i) => i.str.trim())) {
    const row = rows.find((r) => Math.abs(r.y - it.y) < 2.5);
    if (row) row.items.push(it);
    else rows.push({ y: it.y, items: [it] });
  }
  return rows.sort((a, b) => b.y - a.y).map((r) => {
    const cells: string[] = [];
    let end = -Infinity;
    for (const it of r.items.sort((a, b) => a.x - b.x)) {
      if (cells.length && it.x - end < 6) cells[cells.length - 1] += (it.x - end > 1 ? " " : "") + it.str;
      else cells.push(it.str);
      end = it.x + it.width;
    }
    return cells.map((c) => c.trim());
  });
}

const STATEMENTS = [/balance\s+sheet/i, /statement\s+of\s+profit\s+and\s+loss/i, /cash\s+flows?\s+statement|statement\s+of\s+cash\s+flows?/i];

function detectScale(t: string): Scale | null {
  const m = /(?:₹|rs\.?|inr|rupees|amounts?)[^\n]{0,20}\bin\s+(crores?|lakhs?|lacs|millions?|thousands?)/i.exec(t) ?? /\bin\s+(?:₹|rs\.?|inr)\s*(crores?|lakhs?|lacs|millions?|thousands?)/i.exec(t);
  if (!m) return null;
  const w = m[1].toLowerCase();
  return w.startsWith("cr") ? "crore" : w.startsWith("la") ? "lakh" : w.startsWith("mi") ? "million" : "thousand";
}

/** Finds the year each number column belongs to, from the heading "31 March 2025  31 March 2024" or "2024-25". */
function detectYears(lines: string[][]): string[] {
  for (const l of lines.slice(0, 25)) {
    const joined = l.join("  ");
    const span = [...joined.matchAll(/\b20(\d{2})\s*[-–]\s*(\d{2})\b/g)].map((m) => `FY20${m[2]}`);
    if (span.length >= 2) return [...new Set(span)].slice(0, 2);
    const y = [...joined.matchAll(/\b(20\d{2})\b/g)].map((m) => `FY${m[1]}`);
    if (new Set(y).size === 2) return [...new Set(y)];
  }
  return [];
}

export function proposeFromPages(pages: PdfItem[][], fallbackScale: Scale): ParseResult {
  if (pages.reduce((n, p) => n + p.reduce((s, i) => s + i.str.trim().length, 0), 0) < Math.max(40, pages.length * 5)) throw new ImportError("pdf_no_text");
  const candidates: Candidate[] = [];
  let found = 0;
  pages.forEach((items, idx) => {
    const lines = itemsToLines(items);
    const head = lines.slice(0, 12).map((l) => l.join(" ")).join("\n");
    if (!STATEMENTS.some((s) => s.test(head))) return;
    found++;
    const years = detectYears(lines);
    const scale = detectScale(lines.slice(0, 25).map((l) => l.join(" ")).join("\n")) ?? fallbackScale;
    lines.forEach((cells, n) => {
      const numbers: number[] = [];
      let i = cells.length;
      while (i > 1) {
        const v = parseNumber(cells[i - 1]);
        if (v === undefined) break;
        numbers.unshift(v ?? Number.NaN);
        i--;
      }
      const label = cells.slice(0, i).join(" ");
      const metric = matchLineStart(label);
      if (!metric || numbers.length < 2) return;
      // The two right-most columns are the current and previous year; an earlier small integer is the note number.
      numbers.slice(-2).forEach((v, c) => {
        if (Number.isNaN(v)) return;
        const period = years[c] ?? null;
        if (candidates.some((x) => x.metric === metric && x.period === period && x.value === v)) return;
        candidates.push({
          key: `p${idx + 1}l${n}c${c}`, metric, rowLabel: label.slice(0, 120), period, value: v, scale, page: idx + 1,
          locator: cells.join("  ").slice(0, 220), confirmed: false, ...(period ? {} : { error: "unknown_period" as const }),
        });
      });
    });
  });
  if (!found || !candidates.length) throw new ImportError("pdf_no_statements", { pages: pages.length });
  return { adapter: "pdf", candidates, unknown: [], warnings: [{ code: "pdf_confirm" }], detected: { pages: pages.length } };
}

export async function parsePdf(bytes: Uint8Array, opts: { scale: Scale }): Promise<ParseResult> {
  const { getDocumentProxy } = await import("unpdf");
  let doc;
  try {
    doc = await getDocumentProxy(bytes);
  } catch {
    throw new ImportError("pdf_invalid");
  }
  if (doc.numPages > MAX_PAGES) throw new ImportError("too_many_pages", { max: MAX_PAGES });
  const pages: PdfItem[][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    pages.push(content.items.flatMap((it) => ("str" in it ? [{ str: it.str, x: it.transform[4] as number, y: it.transform[5] as number, width: it.width }] : [])));
    page.cleanup();
  }
  return proposeFromPages(pages, opts.scale);
}
