import type { Page } from "@playwright/test";

export const LOCALES = ["en", "hi", "te"] as const;
export const ROUTES = [
  "/", "/workspace", "/workspace?company=DEMO-FORGE", "/companies", "/companies/DEMO-FORGE", "/companies/DEMO-BANK", "/companies/RELIANCE", "/companies/RELIANCE/import",
  "/compare", "/compare?with=DEMO-FORGE,DEMO-CLOUD", "/revenue?company=DEMO-FORGE", "/profitability?company=DEMO-CLOUD", "/debt?company=DEMO-FORGE", "/debt?company=DEMO-BANK",
  "/cash-flow?company=DEMO-FORGE", "/valuation?company=DEMO-FORGE", "/methodology", "/reports", "/watchlist", "/settings",
] as const;
export const at = (locale: string, path: string) => (locale === "en" ? path : `/${locale}${path === "/" ? "" : path}`);

/** Collects console errors and uncaught exceptions for the whole life of the page. */
export function watchErrors(page: Page): string[] {
  const seen: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") seen.push(m.text()); });
  page.on("pageerror", (e) => seen.push(e.message));
  return seen;
}
export async function setTheme(page: Page, theme: "dark" | "light") {
  await page.addInitScript((v) => localStorage.setItem("theme", v), theme);
}
export const sidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
