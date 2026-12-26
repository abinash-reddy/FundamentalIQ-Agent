import type { Period } from "./types";

export const DEFAULT_FY_END_MONTH = 3; // March

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
/** Last calendar day of a month; `m` may run outside 1..12. */
const monthEnd = (y: number, m: number) => iso(y, m + 1, 0);

/** FY2025 with a March year end runs April 2024 to March 2025. */
export function parsePeriod(label: string, fyEndMonth = DEFAULT_FY_END_MONTH): Period | null {
  const m = /^(Q[1-4]|H1)?FY(\d{4})$/.exec(label.trim().toUpperCase().replace(/[\s_]/g, ""));
  if (!m) return null;
  const year = Number(m[2]);
  if (year < 1990 || year > 2100) return null;
  const part = m[1];
  const base = fyEndMonth - 12; // month index just before the first month of the year
  if (!part) return { type: "annual", start: iso(year, base + 1, 1), end: monthEnd(year, fyEndMonth), label: `FY${year}` };
  if (part === "H1") return { type: "half", start: iso(year, base + 1, 1), end: monthEnd(year, base + 6), label: `H1FY${year}` };
  const q = Number(part[1]);
  return {
    type: "quarter",
    start: iso(year, base + (q - 1) * 3 + 1, 1),
    end: monthEnd(year, base + q * 3),
    label: `${part}FY${year}`,
  };
}

/** Builds the reporting period that best describes an arbitrary date range. */
export function periodFromDates(start: string | undefined, end: string, fyEndMonth = DEFAULT_FY_END_MONTH): Period | null {
  const e = new Date(`${end}T00:00:00Z`);
  if (Number.isNaN(e.getTime())) return null;
  const month = e.getUTCMonth() + 1;
  const fy = month > fyEndMonth ? e.getUTCFullYear() + 1 : e.getUTCFullYear();
  const offset = (month - fyEndMonth + 12) % 12 || 12; // months into the financial year
  if (!start) {
    if (offset === 12) return parsePeriod(`FY${fy}`, fyEndMonth);
    return offset % 3 === 0 ? parsePeriod(`Q${offset / 3}FY${fy}`, fyEndMonth) : null;
  }
  const days = (e.getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86_400_000 + 1;
  if (days > 350 && days < 380 && offset === 12) return parsePeriod(`FY${fy}`, fyEndMonth);
  if (days > 80 && days < 100 && offset % 3 === 0) return parsePeriod(`Q${offset / 3}FY${fy}`, fyEndMonth);
  if (days > 170 && days < 195 && offset === 6) return parsePeriod(`H1FY${fy}`, fyEndMonth);
  return null;
}

export function previousLabel(label: string): string | null {
  const m = /^(Q[1-4]|H1)?FY(\d{4})$/.exec(label);
  return m ? `${m[1] ?? ""}FY${Number(m[2]) - 1}` : null;
}

export function priorQuarter(label: string): string | null {
  const m = /^Q([1-4])FY(\d{4})$/.exec(label);
  if (!m) return null;
  const q = Number(m[1]);
  return q === 1 ? `Q4FY${Number(m[2]) - 1}` : `Q${q - 1}FY${m[2]}`;
}

export const periodDays = (p: Period) =>
  p.start ? Math.round((Date.parse(p.end) - Date.parse(p.start)) / 86_400_000) + 1 : 0;

export const pricePeriod = (date: string): Period => ({ type: "instant", end: date, label: `D${date}` });
