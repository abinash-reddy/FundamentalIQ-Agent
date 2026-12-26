import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { at, LOCALES, ROUTES, setTheme, sidewaysScroll, watchErrors } from "./helpers";

const SHOTS = process.env.SHOTS;
for (const locale of LOCALES)
  for (const theme of ["dark", "light"] as const)
    for (const width of [360, 1440]) for (const half of [0, 1])
      test(`every route: ${locale} ${theme} ${width} part ${half + 1}`, async ({ page }) => {
        test.setTimeout(120_000);
        const errors = watchErrors(page);
        await page.setViewportSize({ width, height: width === 360 ? 780 : 900 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await setTheme(page, theme);
        for (const route of ROUTES.filter((_, i) => i % 2 === half)) {
          await test.step(route, async () => {
            await page.goto(at(locale, route));
            await expect(page.locator("h1").first()).toBeVisible();
            await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
            await expect.soft(page.locator("html")).toHaveAttribute("lang", locale);
            expect.soft(await sidewaysScroll(page), `${route} scrolls sideways`).toBeLessThanOrEqual(0);
            expect.soft(await page.locator("body").innerText(), `${route} shows a raw key or bad number`).not.toMatch(/\b(?:NaN|Infinity|undefined|MISSING_MESSAGE)\b|\b(?:calc|fact|reason|page|nav|common|status|charts|risk|import|land)\.[a-z]\w+/);
            // Colours are only judged once finite transitions have ended.
            await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity));
            const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
            expect.soft(axe.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`).join(" | ")}`), `${route} accessibility`).toEqual([]);
            if (SHOTS) await page.screenshot({ path: `${SHOTS}/${locale}-${theme}-${width}${route.replace(/[^\w-]+/g, "_")}.png`, fullPage: true });
          });
        }
        expect(errors).toEqual([]);
      });
