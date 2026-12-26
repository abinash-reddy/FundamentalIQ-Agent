import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { niceTicks } from "@/components/charts/ticks";
import { DIRECTORY } from "@/data/directory/companies";
import { SAMPLES } from "@/data/samples";
import { searchCompanies } from "@/lib/data/search";
import { createFormatter } from "@/lib/format";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import te from "../../messages/te.json";

describe("formatting", () => {
  const make = (locale: "en" | "hi" | "te", unit: "crore" | "lakh" | "million" = "crore") => { const t = createTranslator({ locale, messages: { en, hi, te }[locale] }); return createFormatter(locale, unit, (k) => t(k as never)); };
  it("uses Indian grouping, Latin digits and translated units", () => {
    expect(make("en").money(1_234_567_000_0000)).toBe("₹12,34,567 crore");
    expect(make("hi").money(36_980_000_000)).toBe("₹3,698 करोड़");
    expect(make("te").money(36_980_000_000)).toBe("₹3,698 కోట్లు");
    expect(make("en", "lakh").money(36_980_000_000)).toBe("₹3,69,800 lakh");
    expect(make("en", "million").money(36_980_000_000)).toBe("₹36,980 million");
  });
  it("puts the sign before the currency and never prints negative zero", () => { expect(make("en").money(-630_000_000)).toBe("−₹63 crore"); expect(make("en").percent(-0)).toBe("0.00%"); expect(make("en").perShare(1234.5)).toBe("₹1,234.50"); });
  it("keeps the calendar day in India and Latin digits in dates", () => { expect(make("en").date("2026-03-31")).toBe("31 Mar 2026"); for (const l of ["hi", "te"] as const) expect(make(l).date("2026-03-31")).toMatch(/31.*2026/); });
});
describe("search", () => {
  const find = (q: string) => searchCompanies(DIRECTORY, q)[0]?.symbol;
  it("finds by name, symbol, sector, alias and with typing mistakes", () => {
    expect(find("reliance")).toBe("RELIANCE"); expect(find("INFY")).toBe("INFY"); expect(find("infosis")).toBe("INFY"); expect(find("relaince")).toBe("RELIANCE"); expect(find("hdfc bnak")).toBe("HDFCBANK"); expect(find("larsen")).toBe("LT"); expect(searchCompanies(DIRECTORY, "TATAMOTORS").map((c) => c.symbol).slice(0, 2).sort()).toEqual(["TMCV", "TMPV"]);
  });
  it("returns nothing for nonsense", () => expect(searchCompanies(DIRECTORY, "zzqqxx")).toEqual([]));
  it("never gives a real company sample figures", () => { const real = new Set(DIRECTORY.map((c) => c.symbol)); expect(SAMPLES.some((x) => real.has(x.symbol))).toBe(false); expect(SAMPLES.every((x) => x.company.isSample)).toBe(true); });
});
describe("chart ticks", () => {
  it("are round and cover the data", () => {
    expect(niceTicks([3698, 2140], true)).toEqual([0, 1000, 2000, 3000, 4000]);
    expect(niceTicks([387, -221], true)).toEqual([-400, -200, 0, 200, 400]);
    expect(niceTicks([5], false).length).toBeGreaterThan(1);
    expect(niceTicks([], true)).toEqual([0, 1]);
  });
});
