import { XMLParser } from "fast-xml-parser";
import { periodFromDates } from "@/lib/finance/period";
import { FACT_METRICS, type MetricKey } from "@/lib/finance/types";
import { ImportError, type Candidate, type ImportWarning, type ParseResult } from "../candidates";

const MAX_DEPTH = 24;
type Mapping = Record<string, MetricKey>;

/** Tag names follow the Indian exchange results taxonomy. Anything not listed is reported to the user, never guessed. */
const COMMON: Mapping = {
  OtherIncome: "otherIncome",
  ExceptionalItemsBeforeTax: "exceptionalItems", ExceptionalItems: "exceptionalItems",
  ProfitBeforeTax: "profitBeforeTax", ProfitLossBeforeTax: "profitBeforeTax", ProfitLossFromOrdinaryActivitiesBeforeTax: "profitBeforeTax",
  TaxExpense: "tax",
  ProfitLossForPeriod: "netProfit", ProfitLossForThePeriod: "netProfit",
  ProfitOrLossAttributableToOwnersOfParent: "netProfitOwners",
  BasicEarningsLossPerShareFromContinuingAndDiscontinuedOperations: "epsBasic",
  DilutedEarningsLossPerShareFromContinuingAndDiscontinuedOperations: "epsDiluted",
  Assets: "totalAssets", Liabilities: "totalLiabilities",
  EquityAttributableToOwnersOfParent: "equityOwners", NonControllingInterest: "nonControllingInterest",
  CashFlowsFromUsedInOperatingActivities: "operatingCashFlow",
  CashFlowsFromUsedInInvestingActivities: "investingCashFlow",
  CashFlowsFromUsedInFinancingActivities: "financingCashFlow",
};
const IND_AS: Mapping = {
  ...COMMON,
  RevenueFromOperations: "revenue", FinanceCosts: "financeCost",
  DepreciationDepletionAndAmortisationExpense: "depreciation",
  CurrentAssets: "currentAssets", CurrentLiabilities: "currentLiabilities",
  BorrowingsCurrent: "shortTermDebt", BorrowingsNoncurrent: "longTermDebt",
  CashAndCashEquivalents: "cash", CurrentInvestments: "currentInvestments",
  PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities: "capex",
};
const NBFC: Mapping = { ...COMMON, RevenueFromOperations: "revenue", FinanceCosts: "financeCost", DepreciationDepletionAndAmortisationExpense: "depreciation", CashAndCashEquivalents: "cash" };
const BANK: Mapping = {
  ...COMMON,
  ProvisionsOtherThanTaxAndContingencies: "provisions", Deposits: "deposits", Advances: "advances",
  PercentageOfGrossNpa: "grossNpa", PercentageOfNpa: "netNpa", CapitalAdequacyRatio: "capitalAdequacy",
  ProfitLossForThePeriod: "netProfit",
  BasicEarningsPerShareAfterExtraordinaryItems: "epsBasic", DilutedEarningsPerShareAfterExtraordinaryItems: "epsDiluted",
};
const DESCRIPTIVE = /^(Name|Symbol|ScripCode|ISIN|MSEISymbol|Date|Description|Nature|Whether|Type|Class|LevelOfRounding|ReportingQuarter|Start|End|Is[A-Z]|Disclosure|Remarks)/;

type Node = Record<string, unknown>;
const local = (k: string) => k.slice(k.indexOf(":") + 1);
const arr = (v: unknown): Node[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]) as Node[];
const child = (n: Node | undefined, name: string): unknown => {
  if (!n || typeof n !== "object") return undefined;
  const k = Object.keys(n).find((x) => !x.startsWith("@") && local(x) === name);
  return k ? n[k] : undefined;
};
const text = (v: unknown): string => (v && typeof v === "object" ? String((v as Node)["#text"] ?? "") : String(v ?? "")).trim();

function checkSafety(xml: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new ImportError("xml_unsafe");
  let depth = 0;
  for (const m of xml.matchAll(/<(\/?)([A-Za-z_][^\s/>]*)([^>]*?)(\/?)>/g)) {
    if (m[1]) depth--;
    else if (!m[4]) depth++;
    if (depth > MAX_DEPTH) throw new ImportError("xml_depth", { max: MAX_DEPTH });
  }
}

export function parseXbrl(xml: string, opts: { fyEndMonth: number }): ParseResult {
  checkSafety(xml);
  let doc: Node;
  try {
    doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", processEntities: false, parseTagValue: false, parseAttributeValue: false }).parse(xml, true) as Node;
  } catch {
    throw new ImportError("xml_invalid");
  }
  const root = child(doc, "xbrl") as Node | undefined;
  if (!root) throw new ImportError("xbrl_no_facts");

  const contexts = new Map<string, { start?: string; end: string; segmented: boolean }>();
  for (const c of arr(child(root, "context"))) {
    const p = child(c, "period") as Node | undefined;
    const end = text(child(p, "instant")) || text(child(p, "endDate"));
    const entity = child(c, "entity") as Node | undefined;
    contexts.set(String(c["@id"]), {
      ...(child(p, "startDate") ? { start: text(child(p, "startDate")) } : {}), end,
      segmented: child(c, "scenario") !== undefined || child(entity, "segment") !== undefined,
    });
  }
  const units = new Map(arr(child(root, "unit")).map((u) => [String(u["@id"]), local(text(child(u, "measure")))]));

  const raw: { tag: string; value: string; ctx: string; unit?: string }[] = [];
  for (const [k, v] of Object.entries(root)) {
    if (k.startsWith("@") || ["context", "unit", "schemaRef", "linkbaseRef", "footnoteLink"].includes(local(k))) continue;
    for (const n of arr(v)) if (n && typeof n === "object" && n["@contextRef"]) raw.push({ tag: local(k), value: text(n), ctx: String(n["@contextRef"]), ...(n["@unitRef"] ? { unit: String(n["@unitRef"]) } : {}) });
  }
  if (!raw.length) throw new ImportError("xbrl_no_facts");

  const tags = new Set(raw.map((r) => r.tag));
  const format = tags.has("InterestEarned") ? "bank" : tags.has("ImpairmentOnFinancialInstruments") || tags.has("FeesAndCommissionIncome") ? "nbfc" : "general";
  const map = format === "bank" ? BANK : format === "nbfc" ? NBFC : IND_AS;
  const describe = (re: RegExp) => raw.find((r) => re.test(r.tag))?.value;
  const nature = describe(/^NatureOfReport/)?.toLowerCase();
  const audit = describe(/^WhetherResultsAreAudited/)?.toLowerCase();

  const candidates: Candidate[] = [];
  const unknown = new Set<string>();
  const warnings: ImportWarning[] = [];
  const currencies = new Set<string>();
  const skipped = new Set<string>();
  let segmented = 0;
  const interest = new Map<string, { earned?: number; expended?: number }>();
  const add = (metric: MetricKey, period: string, value: number, tag: string, ctx: string) => {
    const old = candidates.find((c) => c.metric === metric && c.period === period);
    if (old) {
      if (old.value !== value) warnings.push({ code: "xbrl_conflict", params: { tag, period } });
      return;
    }
    candidates.push({ key: `${tag}:${ctx}`, metric, rowLabel: tag, period, value, scale: "units", locator: `${tag}, context ${ctx}`, confirmed: true });
  };

  for (const r of raw) {
    const ctx = contexts.get(r.ctx);
    if (!ctx) continue;
    if (ctx.segmented) { segmented++; continue; }
    if (!r.unit) { if (!DESCRIPTIVE.test(r.tag) && !Number.isNaN(Number(r.value))) unknown.add(r.tag); continue; }
    const value = Number(r.value);
    if (r.value === "" || !Number.isFinite(value)) continue;
    const measure = units.get(r.unit) ?? "";
    if (/^[A-Z]{3}$/.test(measure)) currencies.add(measure);
    const period = periodFromDates(ctx.start, ctx.end, opts.fyEndMonth)?.label;
    if (!period) { skipped.add(`${ctx.start ?? ""} – ${ctx.end}`); continue; }
    if (format === "bank" && (r.tag === "InterestEarned" || r.tag === "InterestExpended")) {
      const e = interest.get(`${period}|${r.ctx}`) ?? {};
      e[r.tag === "InterestEarned" ? "earned" : "expended"] = value;
      interest.set(`${period}|${r.ctx}`, e);
      continue;
    }
    const metric = map[r.tag];
    if (!metric) { unknown.add(r.tag); continue; }
    // XBRL "pure" values are fractions by specification: 0.0123 is 1.23%.
    const pct = FACT_METRICS[metric].unit === "percent" && measure === "pure";
    if (pct && !warnings.some((w) => w.code === "xbrl_percent")) warnings.push({ code: "xbrl_percent" });
    add(metric, period, pct ? Number((value * 100).toPrecision(12)) : value, r.tag, r.ctx);
  }
  for (const [k, e] of interest) {
    const [period, ctx] = k.split("|");
    if (e.earned !== undefined) add("revenue", period, e.earned, "InterestEarned", ctx);
    if (e.earned !== undefined && e.expended !== undefined) add("netInterestIncome", period, e.earned - e.expended, "InterestEarned − InterestExpended", ctx);
  }
  if (!candidates.length) throw new ImportError("xbrl_no_facts");
  if (segmented) warnings.push({ code: "xbrl_segments", params: { count: segmented } });
  if (skipped.size) warnings.push({ code: "xbrl_periods", params: { list: [...skipped].slice(0, 3).join("; ") } });
  if (currencies.size > 1) warnings.push({ code: "xbrl_currency", params: { list: [...currencies].join(", ") } });
  const name = describe(/^NameOfTheCompany|^NameOfCompany/);
  return {
    adapter: "xbrl", candidates, unknown: [...unknown].sort(), warnings,
    detected: {
      format,
      ...(nature && /standalone|(?:un|non)[- ]?consolidated/.test(nature) ? { basis: "standalone" as const } : nature?.includes("consolidated") ? { basis: "consolidated" as const } : {}),
      ...(audit ? { audited: !audit.startsWith("un") } : {}),
      ...(currencies.size === 1 ? { currency: [...currencies][0] } : {}),
      ...(name ? { company: name.slice(0, 120) } : {}),
    },
  };
}
