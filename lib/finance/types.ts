import { z } from "zod";

// Zod normally compiles validators with `new Function`, which the Content Security Policy forbids.
z.config({ jitless: true });

export const BASES = ["consolidated", "standalone"] as const;
export const SCALES = ["units", "thousand", "lakh", "million", "crore"] as const;
export const PERIOD_TYPES = ["annual", "quarter", "half", "ttm", "instant"] as const;
export const PROFILES = ["general", "bank", "nbfc", "insurance"] as const;

export type Basis = (typeof BASES)[number];
export type Scale = (typeof SCALES)[number];
export type Profile = (typeof PROFILES)[number];

export type MetricUnit = "money" | "perShare" | "percent" | "count";
export type StatementKind = "income" | "balance" | "cashflow" | "market" | "bank";

type MetricDef = { statement: StatementKind; unit: MetricUnit };

/** Every value that may be read from a source document. */
export const FACT_METRICS = {
  revenue: { statement: "income", unit: "money" },
  otherIncome: { statement: "income", unit: "money" },
  costOfRevenue: { statement: "income", unit: "money" },
  grossProfit: { statement: "income", unit: "money" },
  operatingExpenses: { statement: "income", unit: "money" },
  ebitda: { statement: "income", unit: "money" },
  depreciation: { statement: "income", unit: "money" },
  operatingProfit: { statement: "income", unit: "money" },
  ebit: { statement: "income", unit: "money" },
  financeCost: { statement: "income", unit: "money" },
  exceptionalItems: { statement: "income", unit: "money" },
  profitBeforeTax: { statement: "income", unit: "money" },
  tax: { statement: "income", unit: "money" },
  netProfit: { statement: "income", unit: "money" },
  netProfitOwners: { statement: "income", unit: "money" },
  epsBasic: { statement: "income", unit: "perShare" },
  epsDiluted: { statement: "income", unit: "perShare" },
  totalAssets: { statement: "balance", unit: "money" },
  currentAssets: { statement: "balance", unit: "money" },
  currentLiabilities: { statement: "balance", unit: "money" },
  totalLiabilities: { statement: "balance", unit: "money" },
  equityOwners: { statement: "balance", unit: "money" },
  nonControllingInterest: { statement: "balance", unit: "money" },
  shortTermDebt: { statement: "balance", unit: "money" },
  longTermDebt: { statement: "balance", unit: "money" },
  leaseLiabilities: { statement: "balance", unit: "money" },
  cash: { statement: "balance", unit: "money" },
  currentInvestments: { statement: "balance", unit: "money" },
  operatingCashFlow: { statement: "cashflow", unit: "money" },
  investingCashFlow: { statement: "cashflow", unit: "money" },
  financingCashFlow: { statement: "cashflow", unit: "money" },
  capex: { statement: "cashflow", unit: "money" },
  sharePrice: { statement: "market", unit: "perShare" },
  sharesOutstanding: { statement: "market", unit: "count" },
  marketCap: { statement: "market", unit: "money" },
  netInterestIncome: { statement: "bank", unit: "money" },
  provisions: { statement: "bank", unit: "money" },
  deposits: { statement: "bank", unit: "money" },
  advances: { statement: "bank", unit: "money" },
  grossNpa: { statement: "bank", unit: "percent" },
  netNpa: { statement: "bank", unit: "percent" },
  capitalAdequacy: { statement: "bank", unit: "percent" },
  casa: { statement: "bank", unit: "percent" },
} as const satisfies Record<string, MetricDef>;

export type MetricKey = keyof typeof FACT_METRICS;
export const METRIC_KEYS = Object.keys(FACT_METRICS) as MetricKey[];

const INSTANT = new Set<MetricKey>([
  ...METRIC_KEYS.filter((k) => FACT_METRICS[k].statement === "balance"),
  "sharePrice", "sharesOutstanding", "marketCap",
  "deposits", "advances", "grossNpa", "netNpa", "capitalAdequacy", "casa",
]);
export const isInstant = (k: MetricKey) => INSTANT.has(k);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const PeriodSchema = z.object({
  type: z.enum(PERIOD_TYPES),
  start: isoDate.optional(),
  end: isoDate,
  label: z.string().min(1).max(24).regex(/^[A-Za-z0-9-]+$/),
});

export const FactSchema = z.object({
  id: z.string().min(1).max(90).regex(/^[A-Za-z0-9.-]+$/),
  metric: z.enum(METRIC_KEYS as [MetricKey, ...MetricKey[]]),
  value: z.number().finite().nullable(),
  missingReason: z.string().max(200).optional(),
  period: PeriodSchema,
  basis: z.enum(BASES),
  audited: z.boolean().nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  reportedScale: z.enum(SCALES),
  source: z.object({
    adapter: z.string().max(30),
    document: z.string().max(200),
    url: z.string().max(500).optional(),
    page: z.number().int().positive().optional(),
    locator: z.string().max(240).optional(),
  }),
  retrievedAt: z.string().max(40),
});

export const CompanySchema = z.object({
  symbol: z.string().min(1).max(24).regex(/^[A-Z0-9&-]+$/),
  name: z.string().min(1).max(120),
  exchange: z.string().max(20),
  isin: z.string().regex(/^[A-Z]{2}[A-Z0-9]{9}\d$/).nullable(),
  sector: z.string().max(60),
  profile: z.enum(PROFILES),
  isSample: z.boolean(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  description: z.string().max(1500).optional(),
});

export const DatasetSchema = z.object({
  symbol: z.string(),
  company: CompanySchema,
  facts: z.array(FactSchema).max(6000),
  updatedAt: z.string(),
});

export type Period = z.infer<typeof PeriodSchema>;
export type Fact = z.infer<typeof FactSchema>;
export type Company = z.infer<typeof CompanySchema>;
export type Dataset = z.infer<typeof DatasetSchema>;

export type CalcStatus = "ok" | "unavailable" | "not_meaningful" | "not_applicable" | "stale";

export const CALC_KEYS = [
  "revenue_growth", "profit_growth", "operating_margin", "net_margin", "ebitda", "operating_profit", "ebit",
  "total_debt", "debt_to_equity", "interest_coverage", "roe", "capital_employed", "roce",
  "free_cash_flow", "cash_conversion", "eps", "pe", "market_cap", "pb", "enterprise_value", "ev_ebitda",
] as const;
export type CalcKey = (typeof CALC_KEYS)[number];
export type CalcUnit = "money" | "percent" | "ratio" | "perShare";

export const CALC_UNIT: Record<CalcKey, CalcUnit> = {
  revenue_growth: "percent", profit_growth: "percent", operating_margin: "percent", net_margin: "percent",
  ebitda: "money", operating_profit: "money", ebit: "money", total_debt: "money", debt_to_equity: "ratio",
  interest_coverage: "ratio", roe: "percent", capital_employed: "money", roce: "percent",
  free_cash_flow: "money", cash_conversion: "ratio", eps: "perShare", pe: "ratio", market_cap: "money",
  pb: "ratio", enterprise_value: "money", ev_ebitda: "ratio",
};

/** Reason and warning codes are translation keys, so results never contain English prose. */
export type ReasonCode =
  | "missing_input" | "no_previous_period" | "previous_not_positive" | "zero_revenue" | "equity_not_positive"
  | "no_interest" | "eps_not_positive" | "ebitda_not_positive" | "capital_not_positive" | "profit_not_positive"
  | "profile_bank" | "profile_insurance" | "needs_full_year" | "no_price" | "stale_price" | "currency_mismatch";
export type WarningCode =
  | "exceptional_items" | "exceptional_unknown" | "closing_balance" | "negative_ebit" | "latest_year_used"
  | "basic_eps_used" | "leases_excluded" | "derived" | "ttm_used" | "summed_eps" | "period_length" | "includes_other_income";

export type CalcResult = {
  id: string;
  key: CalcKey;
  value: number | null;
  status: CalcStatus;
  reason?: ReasonCode;
  missing?: MetricKey[];
  /** Fact ids used as inputs, in formula order. */
  inputs: string[];
  warnings: WarningCode[];
  period: string;
  basis: Basis;
  currency: string;
};
