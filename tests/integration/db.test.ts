import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { createTranslator } from "next-intl";
import Papa from "papaparse";
import { beforeEach, describe, expect, it } from "vitest";
import { SAMPLES } from "@/data/samples";
import { buildEvidence, buildEvidenceInput } from "@/lib/ai/evidence";
import type { SavedReport } from "@/lib/ai/schema";
import { buildTemplateReport } from "@/lib/ai/template";
import { clearAll, closeStore, DB_NAME, exportBackup, getAll, getOne, importBackup, put } from "@/lib/db";
import { toCsv, toJson, toMarkdown } from "@/lib/export";
import { createFormatter } from "@/lib/format";
import { golden } from "../fixtures/dataset";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import te from "../../messages/te.json";

const MESSAGES = { en, hi, te };
function report(locale: "en" | "hi" | "te", ds = SAMPLES[0]) {
  const tr = createTranslator({ locale, messages: MESSAGES[locale] });
  const t = (k: string, v?: Record<string, string | number>) => tr(k as never, v as never) as string;
  const input = buildEvidenceInput(ds, "consolidated", locale);
  const r: SavedReport = { id: `r-${locale}`, version: 1, createdAt: "2026-12-10T06:00:00.000Z", hash: "", input, body: buildTemplateReport(buildEvidence(input), (k, v) => t(k.includes(".") ? k : `tpl.${k}`, v)), interpretation: { kind: "template", reason: "no_key" } };
  return { r, t, f: createFormatter(locale, "crore", t) };
}
beforeEach(async () => { await closeStore(); globalThis.indexedDB = new IDBFactory(); });

describe("storage", () => {
  it("upgrades version 1 without losing data", async () => {
    const old = await openDB(DB_NAME, 1, { upgrade(db) { db.createObjectStore("datasets", { keyPath: "symbol" }); db.createObjectStore("reports", { keyPath: "id" }).createIndex("createdAt", "createdAt"); db.createObjectStore("watchlist", { keyPath: "symbol" }); } });
    await old.put("watchlist", { symbol: "INFY", addedAt: "2026-01-01" });
    old.close();
    expect(await getAll("watchlist")).toEqual([{ symbol: "INFY", addedAt: "2026-01-01" }]);
    await put("recent", { symbol: "INFY", at: "2026-01-02" });
    expect(await getAll("recent")).toHaveLength(1);
  });
  it("survives reopening and skips damaged rows", async () => {
    await put("datasets", golden());
    const raw = await openDB(DB_NAME, 2);
    await raw.put("datasets", { symbol: "BROKEN", facts: "?" });
    raw.close();
    await closeStore();
    expect((await getAll("datasets")).map((d) => d.symbol)).toEqual(["TEST"]);
    expect((await getOne("datasets", "TEST"))?.facts.length).toBe(golden().facts.length);
  });
  it("round-trips a backup and refuses bad or newer ones", async () => {
    await put("datasets", golden());
    await put("reports", report("hi").r);
    const text = await exportBackup();
    await clearAll();
    expect(await getAll("reports")).toEqual([]);
    expect(await importBackup(text)).toBe(2);
    expect((await getOne("reports", "r-hi"))?.input.locale).toBe("hi");
    await expect(importBackup("{}")).rejects.toMatchObject({ code: "backup_invalid" });
    await expect(importBackup(text.replace('"version": 2', '"version": 99'))).rejects.toMatchObject({ code: "backup_newer" });
  });
});

describe("exports", () => {
  it.each(["en", "hi", "te"] as const)("%s files hold values, sources, sample label and disclaimer", (locale) => {
    const { r, t, f } = report(locale);
    const md = toMarkdown(r, f, t), json = JSON.parse(toJson(r, t)) as { sample: boolean; disclaimer: string; calculatedMetrics: unknown[]; verifiedData: { origin: string }[] }, csv = toCsv(r, f, t);
    for (const text of [md, csv]) { expect(text).toContain(MESSAGES[locale].common.sampleBadge); expect(text).toContain(MESSAGES[locale].common.disclaimer); expect(text).not.toMatch(/\{\{|NaN|Infinity|undefined/); }
    expect(md).toContain("₹3,698");
    expect(json).toMatchObject({ sample: true, disclaimer: MESSAGES[locale].common.disclaimer });
    expect(json.verifiedData.every((x) => x.origin === "sample")).toBe(true);
    const rows = Papa.parse<string[]>(csv.slice(1), { skipEmptyLines: true });
    expect(rows.errors).toEqual([]);
    expect(new Set(rows.data.map((x) => x.length))).toEqual(new Set([10]));
    expect(csv.charCodeAt(0)).toBe(0xfeff);
  });
  it("defuses spreadsheet formulas and Markdown in imported names", () => {
    const ds = structuredClone(golden());
    ds.company.name = '=HYPERLINK("http://x")|<b>';
    const { r, t, f } = report("en", ds);
    expect(toCsv(r, f, t)).toContain(`"'=HYPERLINK(""http://x"")|<b>"`);
    expect(toMarkdown(r, f, t)).toContain("\\|\\<b\\>");
  });
  it("labels typed values as user-entered", () => {
    const ds = structuredClone(golden());
    ds.facts.forEach((x) => { x.source.adapter = "manual"; });
    const { r, t, f } = report("en", ds);
    expect(toMarkdown(r, f, t)).toContain("User-entered");
  });
});
