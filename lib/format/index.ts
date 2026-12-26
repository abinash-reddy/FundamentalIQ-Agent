import { fromUnits } from "@/lib/finance/scale";
import { CALC_UNIT, FACT_METRICS, type CalcResult, type CalcUnit, type Fact, type MetricUnit } from "@/lib/finance/types";
import type { Locale } from "@/lib/ai/schema";

export const DISPLAY_UNITS = ["crore", "lakh", "million"] as const;
export type DisplayUnit = (typeof DISPLAY_UNITS)[number];
export type Labels = (key: string) => string;

const SYMBOL: Record<string, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };
const minus = (s: string) => s.replace(/^-/, "−");

/** Latin digits and Indian grouping in every language; millions keep Western grouping. */
export function createFormatter(locale: Locale, unit: DisplayUnit, label: Labels) {
  const grouping = unit === "million" ? "en-US" : "en-IN";
  const num = (v: number, digits: number, min = digits) =>
    minus(new Intl.NumberFormat(grouping, { maximumFractionDigits: digits, minimumFractionDigits: min }).format(Object.is(v, -0) ? 0 : v));
  const sym = (c: string) => SYMBOL[c] ?? `${c} `;
  const signed = (s: string, c: string) => (s.startsWith("−") ? `−${sym(c)}${s.slice(1)}` : `${sym(c)}${s}`);
  const scaled = (v: number) => { const x = fromUnits(v, unit); return num(x, Math.abs(x) >= 1000 ? 0 : Math.abs(x) >= 100 ? 1 : 2, 0); };

  const f = {
    num, scaled,
    unitLabel: (currency = "INR") => `${sym(currency).trim()} ${label(`unit.${unit}`)}`,
    money: (v: number, currency = "INR") => `${signed(scaled(v), currency)} ${label(`unit.${unit}`)}`,
    perShare: (v: number, currency = "INR") => signed(num(v, 2), currency),
    percent: (v: number, digits = 2) => `${num(v, digits)}%`,
    /** Points, not percent, when comparing two percentages. */
    ratio: (v: number) => `${num(v, 2)}×`,
    count: (v: number) => `${scaled(v)} ${label(`unit.${unit}`)}`,
    byUnit: (v: number, u: MetricUnit | CalcUnit, currency?: string) =>
      u === "money" ? f.money(v, currency) : u === "perShare" ? f.perShare(v, currency) : u === "percent" ? f.percent(v) : u === "ratio" ? f.ratio(v) : f.count(v),
    fact: (x: Fact | undefined) => (x && x.value !== null ? f.byUnit(x.value, FACT_METRICS[x.metric].unit, x.currency) : label("status.unavailable")),
    calc: (r: CalcResult) => (r.value !== null ? f.byUnit(r.value, CALC_UNIT[r.key], r.currency) : label(r.reason === "no_interest" ? "status.no_interest" : `status.${r.status}`)),
    date: (iso: string) => new Intl.DateTimeFormat(`${locale}-IN-u-nu-latn`, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso.length === 10 ? `${iso}T06:00:00Z` : iso)),
    dateTime: (iso: string) => new Intl.DateTimeFormat(`${locale}-IN-u-nu-latn`, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso)),
    period: (l: string) => (/^D\d/.test(l) ? f.date(l.slice(1)) : l === "CURRENT" || l === "TTM" ? label(`period.${l.toLowerCase()}`) : l.replace(/^(Q\d|H1)FY/, "$1 FY")),
  };
  return f;
}
export type Formatter = ReturnType<typeof createFormatter>;
