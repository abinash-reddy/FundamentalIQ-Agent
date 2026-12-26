import { createComputer, FactIndex, VALUATION_KEYS, type Computer } from "@/lib/finance/compute";
import { CALC_KEYS, type Basis, type CalcResult, type Dataset, type Fact } from "@/lib/finance/types";
import type { EvidenceInput, Locale } from "./schema";

const QUARTER_METRICS = new Set(["revenue", "netProfit", "netProfitOwners", "epsDiluted", "epsBasic", "ebitda", "operatingProfit", "depreciation", "otherIncome", "financeCost", "profitBeforeTax", "exceptionalItems", "netInterestIncome"]);

/** Picks the facts a report may use: five years, eight quarters of earnings and dated prices. */
export function buildEvidenceInput(ds: Dataset, basis: Basis, locale: Locale): EvidenceInput {
  const ix = new FactIndex(ds, basis);
  const years = new Set(ix.periods("annual").slice(-5).map((p) => p.label));
  const quarters = new Set(ix.periods("quarter").slice(-8).map((p) => p.label));
  const latestQ = ix.periods("quarter").at(-1)?.label;
  const halves = /^H1FY/;
  const prices = ix.facts.filter((f) => f.metric === "sharePrice").sort((a, b) => b.period.end.localeCompare(a.period.end)).slice(0, 8);
  const facts = ix.facts.filter((f) =>
    f.metric !== "sharePrice" && (years.has(f.period.label) || (quarters.has(f.period.label) && (QUARTER_METRICS.has(f.metric) || f.period.label === latestQ)) || (halves.test(f.period.label) && QUARTER_METRICS.has(f.metric))));
  return { version: 1, locale, basis, company: ds.company, facts: [...facts, ...prices].slice(0, 500) };
}

export type Evidence = {
  input: EvidenceInput;
  computer: Computer;
  periods: string[];
  facts: Map<string, Fact>;
  metrics: Map<string, CalcResult>;
};

/** Ratios are always recalculated here; nothing calculated by the browser is accepted. */
export function buildEvidence(input: EvidenceInput, now = new Date()): Evidence {
  const ds: Dataset = { symbol: input.company.symbol, company: input.company, facts: input.facts, updatedAt: "" };
  const computer = createComputer(ds, input.basis, { now });
  const labels = computer.index.periods("annual").map((p) => p.label);
  const metrics = new Map<string, CalcResult>();
  for (const l of labels) for (const k of CALC_KEYS) {
    const r = computer.calc(k, l);
    if (!VALUATION_KEYS.includes(k) || r.status === "ok") metrics.set(r.id, r);
  }
  for (const k of VALUATION_KEYS) { const r = computer.calc(k, "CURRENT"); metrics.set(r.id, r); }
  const periods = [...new Set(input.facts.map((f) => f.period.label))];
  return { input, computer, periods, facts: new Map(input.facts.map((f) => [f.id, f])), metrics };
}

export const BUSINESS_ID = "text:business";

export async function evidenceHash(input: EvidenceInput, model: string, promptVersion: string): Promise<string> {
  const stable = { ...input, facts: input.facts.map(({ retrievedAt: _t, ...f }) => { void _t; return f; }).sort((a, b) => a.id.localeCompare(b.id)) };
  const bytes = new TextEncoder().encode(JSON.stringify([stable, model, promptVersion]));
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
