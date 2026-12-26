import { z } from "zod";
import { BASES, CompanySchema, FactSchema } from "@/lib/finance/types";

export const LOCALES = ["en", "hi", "te"] as const;
export type Locale = (typeof LOCALES)[number];
export const PROMPT_VERSION = "2026-12-1";

export const SECTIONS = [
  "businessOverview", "revenue", "profitability", "debtLiquidity", "cashFlow", "returns", "valuation",
  "strengths", "weaknesses", "risks", "missingInformation", "summary",
] as const;
export type SectionKey = (typeof SECTIONS)[number];
/** An AI report without these is not worth showing; the template report is used instead. */
export const REQUIRED_SECTIONS: SectionKey[] = ["revenue", "profitability", "risks", "summary"];

export const StatementSchema = z.object({
  text: z.string().min(1).max(400),
  evidenceIds: z.array(z.string().max(90)).min(1).max(12),
  confidence: z.enum(["high", "medium", "low"]),
});
export type Statement = z.infer<typeof StatementSchema>;
const list = z.array(StatementSchema).max(5);
export const ReportSchema = z.object({
  businessOverview: list, revenue: list, profitability: list, debtLiquidity: list, cashFlow: list, returns: list,
  valuation: list, strengths: list, weaknesses: list, risks: list, missingInformation: list, summary: list,
});
export type ReportBody = z.infer<typeof ReportSchema>;

export const EvidenceInputSchema = z.object({
  version: z.literal(1),
  locale: z.enum(LOCALES),
  basis: z.enum(BASES),
  company: CompanySchema,
  facts: z.array(FactSchema).min(1).max(500),
});
export type EvidenceInput = z.infer<typeof EvidenceInputSchema>;

export const STAGES = ["load", "validate", "calculate", "evidence", "interpret", "verify"] as const;
export type Stage = (typeof STAGES)[number];
export const AI_ERRORS = [
  "no_key", "invalid_key", "rate_limited", "server_error", "timeout", "blocked", "empty", "truncated", "unverified",
  "bad_request", "too_large", "forbidden", "blocked_data", "busy", "network",
] as const;
export type AiErrorCode = (typeof AI_ERRORS)[number];

export type ResearchEvent =
  | { type: "stage"; stage: Stage; status: "start" | "done" }
  | { type: "result"; body: ReportBody; model: string; generatedAt: string; dropped: number; cached: boolean }
  | { type: "error"; stage: Stage; code: AiErrorCode };

export const SavedReportSchema = z.object({
  id: z.string().min(1).max(60),
  version: z.literal(1),
  createdAt: z.string(),
  hash: z.string(),
  input: EvidenceInputSchema,
  body: ReportSchema,
  interpretation: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("ai"), model: z.string(), generatedAt: z.string(), dropped: z.number() }),
    z.object({ kind: z.literal("template"), reason: z.enum(AI_ERRORS) }),
  ]),
});
export type SavedReport = z.infer<typeof SavedReportSchema>;
