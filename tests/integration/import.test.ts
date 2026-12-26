import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { candidatesToFacts, ImportError, type ParseResult } from "@/lib/data/candidates";
import { parseCsv, templateCsv, TEMPLATES } from "@/lib/data/parsers/csv";
import { checkFile } from "@/lib/data/parsers/files";
import { matchLabel, parseNumber } from "@/lib/data/parsers/labels";
import { parsePdf } from "@/lib/data/parsers/pdf";
import { parseXbrl } from "@/lib/data/parsers/xbrl";
import { PROVIDERS } from "@/lib/data/providers";
import { createComputer } from "@/lib/finance/compute";
import type { Dataset } from "@/lib/finance/types";
import { mergeFacts, validateDataset } from "@/lib/finance/validate";
import { makeDataset } from "../fixtures/dataset";
import { makePdf, samplePdf } from "../fixtures/pdf";

const file = (n: string) => readFileSync(new URL(`../fixtures/files/${n}`, import.meta.url), "utf8");
const csv = (text: string) => parseCsv(text, { scale: "crore", fyEndMonth: 3 });
const xml = (text: string) => parseXbrl(text, { fyEndMonth: 3 });
const save = (r: ParseResult, profile: "general" | "bank" = "general"): Dataset => {
  const facts = candidatesToFacts(r.candidates, { basis: r.detected.basis ?? "consolidated", currency: "INR", audited: r.detected.audited ?? null, fyEndMonth: 3, adapter: r.adapter, document: "test-file", now: "2026-01-01T00:00:00Z" });
  return { ...makeDataset({}, { profile }), facts };
};
const value = (r: ParseResult, metric: string, period: string) => r.candidates.find((c) => c.metric === metric && c.period === period)?.value;
const code = (fn: () => unknown) => { try { fn(); } catch (e) { return e instanceof ImportError ? { code: e.code, ...e.params } : String(e); } return "no error"; };

describe("CSV", () => {
  it("goes from file to correct ratios", () => {
    const ds = save(csv(file("valid.csv")));
    const c = createComputer(ds, "consolidated");
    expect(ds.facts).toHaveLength(57);
    expect(c.fact("revenue", "FY2026")).toMatchObject({ value: 13_200_000_000, reportedScale: "crore", source: { document: "test-file", locator: "line 2, column FY2026" } });
    expect(c.calc("net_margin", "FY2025").value).toBeCloseTo(9.375, 6);
    expect(c.calc("free_cash_flow", "FY2026").value).toBe(950_000_000);
    expect(validateDataset(ds, new Date("2026-06-01")).filter((i) => i.level === "block")).toEqual([]);
  });
  it("blocks a lakh and crore mix-up", () => expect(validateDataset(save(csv(file("unit-error.csv"))), new Date("2025-06-01")).some((i) => i.level === "block" && i.code === "scale_jump")).toBe(true));
  it("reports each bad cell with its line and keeps good ones", () => {
    const r = csv(file("errors.csv"));
    expect(r.candidates.filter((c) => c.error).map((c) => [c.line, c.error])).toEqual([[2, "not_a_number"], [2, "unknown_period"], [3, "unknown_metric"], [3, "unknown_period"], [4, "unknown_period"]]);
    expect(r.unknown).toEqual(["Mystery line"]);
    expect(value(r, "netProfit", "FY2025")).toBe(-112500.5);
    expect(save(r).facts.map((f) => f.id)).toEqual(["netProfit.FY2025.consolidated"]);
  });
  it("rejects files that cannot be used", () => {
    expect(code(() => csv("a,b\n1,2"))).toMatchObject({ code: "csv_no_periods" });
    expect(code(() => csv('metric,FY2025\nrevenue,"12'))).toMatchObject({ code: "csv_invalid" });
    expect(code(() => csv(""))).toMatchObject({ code: "file_empty" });
    expect(code(() => csv(`metric,FY2025\n${"revenue,1\n".repeat(2100)}`))).toMatchObject({ code: "too_many_rows" });
  });
  it("keeps blanks as missing, never zero", () => expect(save(csv("metric,FY2025\nrevenue,\nnetProfit,-")).facts.map((f) => f.value)).toEqual([null, null]));
  it("reads its own templates", () => {
    for (const k of ["annual", "quarterly", "bank"] as const) {
      const r = csv(templateCsv(k));
      expect(r.unknown).toEqual([]);
      expect(r.candidates).toHaveLength(TEMPLATES[k].metrics.length * TEMPLATES[k].periods.length);
    }
  });
});

describe("numbers and labels", () => {
  it.each([["1,23,456.7", 123456.7], ["(45)", -45], ["-45", -45], ["₹ 12", 12], ["", null], ["-", null], ["n.a.", null], ["12a", undefined]])("reads %s", (raw, want) => expect(parseNumber(raw)).toBe(want));
  it("does not guess unknown labels", () => { expect(matchLabel("Revenue from operations")).toBe("revenue"); expect(matchLabel("Revenue mood")).toBeNull(); });
});

describe("XBRL (synthetic files)", () => {
  it("reads a non-financial result", () => {
    const r = xml(file("synthetic-general.xml"));
    expect(r.detected).toMatchObject({ format: "general", basis: "consolidated", audited: true, currency: "INR", company: "Synthetic Works Limited" });
    expect(value(r, "revenue", "FY2025")).toBe(12_000_000_000);
    expect(value(r, "revenue", "Q4FY2025")).toBe(3_200_000_000);
    expect(value(r, "epsDiluted", "FY2025")).toBe(11.25);
    expect(r.unknown).toEqual(["SomeBrandNewTag"]);
    expect(r.warnings.map((w) => w.code)).toEqual(["xbrl_segments"]);
    expect(createComputer(save(r), "consolidated").calc("debt_to_equity", "FY2025").value).toBeCloseTo(0.425, 9);
  });
  it("reads a bank result with bank rules", () => {
    const r = xml(file("synthetic-bank.xml"));
    expect(r.detected).toMatchObject({ format: "bank", basis: "standalone", audited: false });
    expect(value(r, "netInterestIncome", "FY2025")).toBe(4_000_000_000);
    expect(value(r, "grossNpa", "FY2025")).toBe(2.15);
    expect(r.warnings.map((w) => w.code)).toContain("xbrl_percent");
    expect(createComputer(save(r, "bank"), "standalone").calc("debt_to_equity", "FY2025").status).toBe("not_applicable");
  });
  it("does not mistake unconsolidated for consolidated", () => expect(xml(file("synthetic-general.xml").replace(">Consolidated<", ">Unconsolidated<")).detected.basis).toBe("standalone"));
  it("refuses entity tricks, damaged XML and empty documents", () => {
    expect(code(() => xml('<!DOCTYPE x [<!ENTITY a "b">]><x>&a;</x>'))).toMatchObject({ code: "xml_unsafe" });
    expect(code(() => xml("<a><b></a>"))).toMatchObject({ code: "xml_invalid" });
    expect(code(() => xml(`${"<a>".repeat(40)}${"</a>".repeat(40)}`))).toMatchObject({ code: "xml_depth" });
    expect(code(() => xml("<rss><item/></rss>"))).toMatchObject({ code: "xbrl_no_facts" });
  });
  it("keeps the first of two conflicting values and says so", () => {
    const r = xml(file("synthetic-general.xml").replace("</xbrli:xbrl>", '<t:Assets contextRef="I" unitRef="INR">1</t:Assets></xbrli:xbrl>'));
    expect(value(r, "totalAssets", "FY2025")).toBe(15_000_000_000);
    expect(r.warnings.map((w) => w.code)).toContain("xbrl_conflict");
  });
});

describe("PDF (generated files)", () => {
  it("suggests values with page, scale and year, all unconfirmed", async () => {
    const r = await parsePdf(samplePdf(), { scale: "crore" });
    expect(r.candidates.map((c) => [c.metric, c.period, c.value, c.scale, c.page, c.confirmed])).toEqual([
      ["totalAssets", "FY2025", 150000, "lakh", 2, false], ["totalAssets", "FY2024", 140000, "lakh", 2, false],
      ["currentLiabilities", "FY2025", 40000, "lakh", 2, false], ["currentLiabilities", "FY2024", 40000, "lakh", 2, false],
    ]);
    expect(save(r).facts).toEqual([]);
    expect(save({ ...r, candidates: r.candidates.map((c) => ({ ...c, confirmed: true })) }).facts[0].value).toBe(15_000_000_000);
  });
  it("explains scans, pages without statements and damaged files", async () => {
    await expect(parsePdf(makePdf([[]]), { scale: "crore" })).rejects.toMatchObject({ code: "pdf_no_text" });
    await expect(parsePdf(makePdf([[["A long letter to shareholders without any financial tables in it.", 40, 700]]]), { scale: "crore" })).rejects.toMatchObject({ code: "pdf_no_statements" });
    await expect(parsePdf(new TextEncoder().encode("%PDF-1.4 broken"), { scale: "crore" })).rejects.toMatchObject({ code: "pdf_invalid" });
  });
});

describe("file checks", () => {
  const bytes = (s: string) => new TextEncoder().encode(s);
  it("compares extension with content", () => {
    expect(checkFile("a.csv", 9, bytes("metric,FY"))).toBe("csv");
    expect(code(() => checkFile("a.csv", 9, bytes("%PDF-1.4")))).toMatchObject({ code: "file_signature" });
    expect(code(() => checkFile("a.xml", 9, bytes("<html>")))).toMatchObject({ code: "file_signature" });
    expect(code(() => checkFile("a.exe", 9, bytes("MZ")))).toMatchObject({ code: "file_type" });
    expect(code(() => checkFile("a.csv", 6e6, bytes("m")))).toMatchObject({ code: "file_size", max: 5 });
    expect(code(() => checkFile("a.csv", 0, bytes("")))).toMatchObject({ code: "file_empty" });
  });
});

describe("providers", () => {
  const get = (id: string) => PROVIDERS.find((p) => p.id === id)!;
  const input = { scale: "crore", fyEndMonth: 3 } as const;
  it("returns a stated reason instead of throwing or inventing data", async () => {
    expect(await get("xbrl").load({ ...input, file: new File(["%PDF-1.4"], "a.xml") })).toMatchObject({ status: "unavailable", reason: "file_signature" });
    expect(await get("csv").load(input)).toMatchObject({ status: "unavailable", reason: "file_empty" });
    expect(await get("unofficial").isAvailable()).toMatchObject({ ok: false, reason: "terms" });
    expect(await get("sample").load({ ...input, symbol: "RELIANCE" })).toMatchObject({ status: "unavailable" });
  });
  it("never uses sample data for a real company", async () => {
    const r = await get("sample").load({ ...input, symbol: "DEMO-FORGE" });
    expect(r.status === "data" && r.dataset?.company.isSample).toBe(true);
  });
});
it("replaces restated values on a second import", () => {
  const first = save(csv("metric,FY2025\nrevenue,100")).facts;
  const m = mergeFacts(first, save(csv("metric,FY2025\nrevenue,110")).facts);
  expect(m).toMatchObject({ restated: 1 });
  expect(m.facts).toHaveLength(1);
  expect(m.facts[0].value).toBe(1_100_000_000);
});
