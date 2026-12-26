import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Download, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { samplePdf } from "../fixtures/pdf";
import { at, LOCALES, sidewaysScroll, watchErrors } from "./helpers";

const FILES = "tests/fixtures/files";
const card = (page: Page, key: string) => page.getByTestId(`card-${key}`).first();
const read = async (d: Download) => readFileSync(await d.path(), "utf8");
async function importFile(page: Page, symbol: string, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto(`/companies/${symbol}/import`);
  await page.getByTestId("file").setInputFiles(file);
}

test("search with a typing mistake opens the company and its empty state", async ({ page }) => {
  await page.goto("/");
  const box = page.locator("#discover").getByRole("combobox");
  await box.fill("relaince");
  await page.getByRole("option", { name: /Reliance Industries/ }).click();
  await expect(page).toHaveURL(/\/companies\/RELIANCE/);
  await expect(page.getByText("No data yet").first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText("₹");
  await page.getByRole("link", { name: "Import a file" }).click();
  await expect(page).toHaveURL(/import$/);
});

test("CSV import leads to correct figures and a saved report that survives a reload", async ({ page }) => {
  const errors = watchErrors(page);
  await importFile(page, "ITC", `${FILES}/valid.csv`);
  await expect(page.getByRole("heading", { name: "Review before saving" })).toBeVisible();
  await page.getByRole("button", { name: "Save 57 values" }).click();
  await expect(page).toHaveURL(/\/companies\/ITC$/);
  await expect(card(page, "revenue")).toContainText("₹1,320 crore");
  await expect(card(page, "revenue")).toContainText("valid.csv");
  await expect(card(page, "net_margin")).toContainText("10.53%");
  await expect(page.locator("main")).not.toContainText("Fictional sample");
  await page.getByRole("button", { name: "Create report without AI" }).click();
  await page.getByRole("link", { name: "Open and export" }).click();
  await expect(page).toHaveURL(/\/reports\/[\w-]+$/);
  await page.reload();
  await expect(page.getByText("Template report (no AI)").first()).toBeVisible();
  await expect(page.locator("main")).toContainText("Revenue was ₹1,320 crore in FY2026, a rise of 10.00% from the year before.");
  await expect(page.locator("main")).not.toContainText("{{");
  expect(errors).toEqual([]);
});

test("a lakh and crore mix-up cannot be saved", async ({ page }) => {
  await importFile(page, "ITC", `${FILES}/unit-error.csv`);
  await expect(page.getByText("Fix these problems before saving")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Save \d/ })).toBeDisabled();
});

test("XBRL imports as a bank with bank measures", async ({ page }) => {
  await importFile(page, "HDFCBANK", `${FILES}/synthetic-bank.xml`);
  await expect(page.getByText("Percentages were stored as fractions")).toBeVisible();
  await page.getByRole("button", { name: /^Save \d/ }).click();
  await expect(page).toHaveURL(/HDFCBANK$/);
  await page.goto("/debt?company=HDFCBANK&basis=standalone");
  await expect(card(page, "grossNpa")).toContainText("2.15%");
  await expect(card(page, "debt_to_equity")).toContainText("Not applicable");
});

test("PDF values must be ticked before they can be saved", async ({ page }) => {
  await importFile(page, "LT", { name: "report.pdf", mimeType: "application/pdf", buffer: Buffer.from(samplePdf()) });
  // Reading a PDF starts a worker and pdf.js, which is slow while eight browsers share the CPU.
  await expect(page.getByText("0 of 4 values confirmed")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: /^Save 0/ })).toBeDisabled();
  await page.getByRole("checkbox", { name: /Total assets FY2025/ }).check();
  await page.getByRole("button", { name: "Save 1 value" }).click();
  await expect(page).toHaveURL(/LT$/);
});

test("bad files give a clear reason", async ({ page }) => {
  await page.goto("/companies/TCS/import");
  for (const [name, text, message] of [["a.xml", "%PDF-1.4", "do not match the file type"], ["b.csv", "a,b\n1,2", "No periods in the first row"], ["c.xml", '<!DOCTYPE a [<!ENTITY b "c">]><a/>', "not allowed for safety"], ["d.txt", "x", "Use a .xml"]] as const) {
    await page.getByTestId("file").setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
    await expect(page.getByText(message)).toBeVisible();
  }
});

test("typed values and a price give a P/E, marked as user-entered", async ({ page }) => {
  await page.goto("/companies/INFY/import");
  await page.getByRole("button", { name: "Type values" }).click();
  await page.getByLabel("Period").selectOption("FY2026");
  for (const [k, v] of [["Revenue", "1000"], ["Net profit", "100"], ["Diluted EPS", "10"], ["Total assets", "500"], ["Total liabilities", "200"], ["Owners' equity", "290"]] as const) await page.getByLabel(k, { exact: true }).fill(v);
  await expect(page.getByText("Assets differ from liabilities plus equity by 10")).toBeVisible();
  await page.getByLabel("Owners' equity", { exact: true }).fill("300");
  await expect(page.getByText("The balance sheet balances.")).toBeVisible();
  await page.getByRole("button", { name: "Review values" }).click();
  await page.getByRole("button", { name: "Save 6 values" }).click();
  await expect(page).toHaveURL(/INFY$/);
  await page.goto("/companies/INFY/import");
  await page.getByRole("button", { name: "Add share price" }).click();
  await page.getByLabel("Share price").fill("250");
  await page.getByLabel("Price date").fill(new Date().toISOString().slice(0, 10));
  await page.getByRole("button", { name: "Save price" }).click();
  await expect(page).toHaveURL(/INFY$/);
  await page.goto("/valuation?company=INFY");
  await expect(card(page, "pe")).toContainText("25.00×");
  await card(page, "pe").getByRole("button", { name: "How is this calculated?" }).click();
  await expect(page.getByRole("dialog")).toContainText("Typed by you");
});

test("calculation details show the formula and inputs", async ({ page }) => {
  await page.goto("/profitability?company=DEMO-FORGE");
  await card(page, "net_margin").getByRole("button", { name: "How is this calculated?" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("₹289 crore");
  await expect(sheet).toContainText("₹3,698 crore");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("chart and table show the same values", async ({ page }) => {
  await page.goto("/revenue?company=DEMO-FORGE");
  const chart = page.locator("figure").filter({ has: page.getByRole("heading", { name: "Revenue", exact: true }) });
  await expect(chart.locator(".recharts-bar-rectangle")).toHaveCount(5);
  await chart.getByRole("button", { name: "Table" }).click();
  await expect(chart.locator("tbody tr")).toHaveText([/FY2022\s*₹2,140 crore/, /FY2023/, /FY2024/, /FY2025/, /FY2026\s*₹3,698 crore/]);
});

test("the what-if price changes multiples and rejects nonsense", async ({ page }) => {
  await page.goto("/valuation?company=DEMO-FORGE");
  const box = page.getByLabel("Share price to test");
  await box.fill("684");
  await expect(page.locator("dl[aria-live]")).toContainText("28.56×");
  await box.fill("-5");
  await expect(page.getByText("Enter a price above zero.")).toBeVisible();
});

test("comparison aligns periods and keeps samples apart", async ({ page }) => {
  await page.goto("/compare");
  await page.getByRole("button", { name: "Compare the samples" }).click();
  await expect(page.locator("main table").first()).toContainText("Aranyak");
  await expect(page.locator("main")).toContainText("different industries");
  await expect(page.locator("main table").first()).toContainText("Not applicable");
  await expect(page.locator("main")).not.toContainText(/winner|best/i);
});

for (const locale of LOCALES)
  test(`all four exports open and match: ${locale}`, async ({ page }) => {
    const m = JSON.parse(readFileSync(`messages/${locale}.json`, "utf8")) as { ai: { runTemplate: string; open: string }; common: { sampleBadge: string; disclaimer: string }; export: { pdf: string } };
    await page.goto(at(locale, "/workspace?company=DEMO-FORGE"));
    await page.getByRole("button", { name: m.ai.runTemplate }).click();
    await page.getByRole("link", { name: m.ai.open }).click();
    const files: Record<string, string> = {};
    for (const name of ["Markdown", "JSON", "CSV"]) {
      const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
      files[name] = await read(d);
    }
    expect(files.Markdown).toContain(m.common.disclaimer);
    expect(files.Markdown).toContain("₹3,698");
    expect((JSON.parse(files.JSON) as { sample: boolean; language: string })).toMatchObject({ sample: true, language: locale });
    expect(Papa.parse(files.CSV.trim()).errors).toEqual([]);
    await page.getByRole("link", { name: m.export.pdf }).click();
    await expect(page).toHaveURL(/print$/);
    await expect(page.locator("body")).toContainText(m.common.disclaimer);
    const pdf = await page.pdf({ format: "A4" });
    if (process.env.SHOTS) (await import("node:fs")).writeFileSync(`${process.env.SHOTS}/report-${locale}.pdf`, pdf);
    const { extractText, getDocumentProxy } = await import("unpdf");
    const doc = await getDocumentProxy(new Uint8Array(pdf));
    const { text } = await extractText(doc, { mergePages: true });
    expect(doc.numPages).toBeGreaterThan(1);
    expect(text).toContain("Aranyak Demo Forgings");
    expect(text).toContain("3,698");
  });

test("watchlist, backup and delete work across reloads", async ({ page }) => {
  await page.goto("/companies/DEMO-CLOUD");
  await page.getByRole("button", { name: "Add to watchlist" }).click();
  await expect(page.getByRole("button", { name: "In watchlist" })).toBeVisible();
  await page.goto("/watchlist");
  await page.reload();
  await expect(page.locator("main")).toContainText("DEMO-CLOUD");
  await page.goto("/settings");
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export" }).click()]);
  const backup = await read(d);
  await page.getByRole("button", { name: "Delete all data" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete all data" }).click();
  await expect(page.getByText("All data deleted.")).toBeVisible();
  await page.goto("/watchlist");
  await expect(page.getByText("Your watchlist is empty")).toBeVisible();
  await page.goto("/settings");
  await page.locator('input[type="file"]').setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(backup) });
  await expect(page.getByText("1 item restored.")).toBeVisible();
  await page.goto("/watchlist");
  await expect(page.locator("main")).toContainText("DEMO-CLOUD");
});

test("switching language keeps the route and its filters", async ({ page }) => {
  for (const path of ["/", "/debt?company=DEMO-FORGE&view=quarterly", "/companies/DEMO-BANK", "/compare?with=DEMO-FORGE,DEMO-CLOUD", "/methodology", "/settings"]) {
    // The chosen language is remembered in a cookie, so each round starts fresh.
    await page.context().clearCookies();
    await page.goto(path);
    await page.getByRole("button", { name: /^Language/ }).first().click();
    await page.getByRole("menuitemradio", { name: "తెలుగు" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "te");
    const url = new URL(page.url());
    expect(url.pathname + url.search).toBe(at("te", path));
  }
});

test("theme choice is applied and remembered", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(page.locator("html")).toHaveClass(/light/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/light/);
});

test("keyboard only: skip link, search, controls", async ({ page }) => {
  await page.goto("/workspace");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  const box = page.getByRole("banner").getByRole("combobox");
  await box.focus();
  await page.keyboard.type("aranyak");
  await expect(page.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/DEMO-FORGE/);
  await page.getByRole("radio", { name: "Annual" }).or(page.getByRole("button", { name: "Annual" })).first().focus();
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement!); return s.outlineStyle !== "none" || s.boxShadow !== "none"; });
  expect(ring).toBe(true);
});

test.describe("phone", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
  test("menus open, trap focus and lead somewhere; targets are large enough", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).tap();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("dialog").getByRole("link", { name: "Open Research Workspace" }).tap();
    await expect(page).toHaveURL(/workspace/);
    await page.getByRole("button", { name: "Open menu" }).tap();
    await page.getByRole("dialog").getByRole("link", { name: "Compare" }).tap();
    await expect(page).toHaveURL(/compare/);
    await page.goto("/debt?company=DEMO-FORGE");
    await expect(card(page, "total_debt")).toBeVisible();
    const small = await page.locator("main button:visible, header button:visible").evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 24 || r.width < 24; }).map((e) => e.textContent));
    expect(small).toEqual([]);
  });
  test("the poster stays until the first touch, and the page scrolls through the scene", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-scene]")).toHaveAttribute("data-scene", "poster");
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.locator("[data-scene]")).toHaveCSS("touch-action", "pan-y");
  });
});

for (const width of [390, 768, 1024, 1920])
  test(`no sideways scrolling at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/companies/DEMO-FORGE", "/te/compare?with=DEMO-FORGE,DEMO-CLOUD,DEMO-BANK", "/hi/import-missing"]) {
      await page.goto(path);
      expect(await sidewaysScroll(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  });

test("reduced motion: everything is visible at once and the scene stands still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("[data-scene=live] canvas")).toBeVisible({ timeout: 20_000 });
  const frames = await page.evaluate(async () => {
    const gl = document.querySelector("canvas")!.getContext("webgl2")!;
    let n = 0;
    const real = gl.drawElements.bind(gl);
    gl.drawElements = (...a) => { n++; real(...a); };
    await new Promise((r) => setTimeout(r, 1200));
    return n;
  });
  expect(frames).toBe(0);
  for (const id of ["revenue", "valuation", "how", "faq"]) await expect(page.locator(`#${id}`)).toHaveCSS("opacity", "1");
});

test("without WebGL the drawn poster stays and nothing fails", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) { return type.startsWith("webgl") ? null : (real as (...a: unknown[]) => unknown).call(this, type, ...rest); } as typeof real; });
  await page.goto("/");
  await page.waitForTimeout(3000);
  await expect(page.locator("[data-scene]")).toHaveAttribute("data-scene", "poster");
  await expect(page.locator("[data-scene] svg").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("without JavaScript the landing page is readable", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "See whether growth reaches the bottom line" })).toBeVisible();
});

test("no key: the server says so and a template report is offered", async ({ page, request }) => {
  expect(await (await request.get("/api/health")).json()).toMatchObject({ ai: { configured: false } });
  await page.goto("/workspace?company=DEMO-BANK");
  await expect(page.getByText("Connect Gemini")).toBeVisible();
  await page.getByRole("button", { name: "Create report without AI" }).click();
  await expect(page.getByText("Debt ratios are not applied to lenders")).toBeVisible();
  const axe = await new AxeBuilder({ page }).include("#ai-report").analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
});

/** The server's answers are imitated here only to test the interface; real Gemini calls are covered by test:gemini. */
test("AI answers stream in, save, and a failure falls back to the template", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("fiq-prefs", JSON.stringify({ state: { unit: "crore", reduceMotion: false, includeLeases: false, lastCompany: null, aiConsent: true }, version: 1 })));
  await page.route("**/api/health", (r) => r.fulfill({ json: { ai: { configured: true, model: "test-model" } } }));
  const empty = Object.fromEntries(["businessOverview", "revenue", "profitability", "debtLiquidity", "cashFlow", "returns", "valuation", "strengths", "weaknesses", "risks", "missingInformation", "summary"].map((k) => [k, []]));
  const line = { text: "Net margin was {{metric:net_margin.FY2026}}.", evidenceIds: ["net_margin.FY2026"], confidence: "high" };
  let fail = false;
  await page.route("**/api/research", (r) => r.fulfill({ contentType: "application/x-ndjson", body: `${JSON.stringify({ type: "stage", stage: "load", status: "start" })}\n${JSON.stringify(fail ? { type: "error", stage: "interpret", code: "rate_limited" } : { type: "result", body: { ...empty, profitability: [line] }, model: "test-model", generatedAt: "2026-12-10T00:00:00Z", dropped: 1, cached: false })}\n` }));
  await page.goto("/workspace?company=DEMO-FORGE");
  await page.getByRole("button", { name: "Create report" }).click();
  await expect(page.locator("#ai-report")).toContainText("Net margin was 7.82%.");
  await expect(page.locator("#ai-report")).toContainText("1 statement was removed");
  fail = true;
  await page.goto("/workspace?company=DEMO-CLOUD");
  await page.getByRole("button", { name: "Create report" }).click();
  await expect(page.getByText("The Gemini quota is used up for now.")).toBeVisible();
  await expect(page.locator("#ai-report")).toContainText("Template report (no AI)");
});

test("security headers are set and pages need no inline script exceptions", async ({ request }) => {
  const r = await request.get("/");
  const csp = r.headers()["content-security-policy"];
  expect(csp).toContain("'strict-dynamic'");
  expect(csp).not.toMatch(/script-src[^;]*'unsafe-(inline|eval)'/);
  expect(r.headers()["x-content-type-options"]).toBe("nosniff");
  expect(r.headers()["x-powered-by"]).toBeUndefined();
});
