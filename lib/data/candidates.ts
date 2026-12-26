import { parsePeriod, pricePeriod } from "@/lib/finance/period";
import { toUnits } from "@/lib/finance/scale";
import { FACT_METRICS, isInstant, type Basis, type Fact, type MetricKey, type Scale } from "@/lib/finance/types";

/** One value proposed by an importer. Nothing becomes a Fact until the user saves it. */
export type Candidate = {
  key: string;
  metric: MetricKey | null;
  rowLabel: string;
  period: string | null;
  value: number | null;
  scale: Scale;
  error?: "not_a_number" | "unknown_metric" | "unknown_period";
  line?: number;
  page?: number;
  locator?: string;
  confirmed: boolean;
};
export type ImportWarning = { code: string; params?: Record<string, string | number> };
export type ParseResult = {
  adapter: "csv" | "xbrl" | "pdf" | "manual";
  candidates: Candidate[];
  unknown: string[];
  warnings: ImportWarning[];
  detected: { basis?: Basis; audited?: boolean; currency?: string; format?: "general" | "bank" | "nbfc"; company?: string; pages?: number };
};
export type ImportErrorCode =
  | "file_type" | "file_signature" | "file_size" | "file_empty" | "xml_unsafe" | "xml_invalid" | "xml_depth" | "xbrl_no_facts"
  | "csv_no_periods" | "csv_invalid" | "too_many_rows" | "too_many_pages" | "pdf_invalid" | "pdf_no_text" | "pdf_no_statements" | "timeout";
export class ImportError extends Error {
  constructor(readonly code: ImportErrorCode, readonly params: Record<string, string | number> = {}) {
    super(code);
  }
}

export type CommitOptions = {
  basis: Basis; currency: string; audited: boolean | null; fyEndMonth: number; adapter: string; document: string; now?: string;
};

export function candidatesToFacts(list: Candidate[], o: CommitOptions): Fact[] {
  const retrievedAt = o.now ?? new Date().toISOString();
  const facts: Fact[] = [];
  for (const c of list) {
    if (!c.confirmed || !c.metric || !c.period || c.error) continue;
    const unit = FACT_METRICS[c.metric].unit;
    const date = /^D(\d{4}-\d{2}-\d{2})$/.exec(c.period);
    const base = date ? pricePeriod(date[1]) : parsePeriod(c.period, o.fyEndMonth);
    if (!base) continue;
    const period = !date && isInstant(c.metric) ? { type: "instant" as const, end: base.end, label: base.label } : base;
    const quarterly = base.type === "quarter";
    facts.push({
      id: `${c.metric}.${period.label}.${o.basis}`,
      metric: c.metric,
      value: c.value === null ? null : unit === "money" || unit === "count" ? toUnits(c.value, c.scale) : c.value,
      ...(c.value === null ? { missingReason: quarterly ? "Not reported this quarter" : "Blank in the source" } : {}),
      period, basis: o.basis, audited: o.audited, currency: o.currency, reportedScale: c.scale,
      source: {
        adapter: o.adapter, document: o.document.slice(0, 200),
        ...(c.page ? { page: c.page } : {}),
        ...(c.locator || c.line ? { locator: (c.locator ?? `line ${c.line}`).slice(0, 240) } : {}),
      },
      retrievedAt,
    });
  }
  return facts;
}
