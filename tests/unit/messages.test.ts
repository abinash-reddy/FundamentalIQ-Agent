import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import te from "../../messages/te.json";

type Tree = { [key: string]: string | Tree };
const flat = (tree: Tree, prefix = ""): Record<string, string> => Object.fromEntries(Object.entries(tree).flatMap(([k, v]) => (typeof v === "string" ? [[prefix + k, v]] : Object.entries(flat(v, `${prefix}${k}.`)))));
const placeholders = (s: string) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).filter((w) => !/^(one|other|zero)$/.test(w ?? "")))].sort();
const EN = flat(en);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(f) ? [p] : []; });
}

describe.each([["hi", hi as Tree], ["te", te as Tree]])("messages/%s", (_, tree) => {
  const other = flat(tree);
  it("has exactly the English keys", () => expect(Object.keys(other).sort()).toEqual(Object.keys(EN).sort()));
  it("keeps every placeholder", () => {
    for (const [k, v] of Object.entries(EN)) {
      // Text inside plural branches such as {Save # value} is not a placeholder.
      const clean = (s: string) => placeholders(s.replace(/(one|other) \{[^{}]*\}/g, ""));
      expect(clean(other[k] ?? ""), k).toEqual(clean(v));
    }
  });
  it("is translated, not copied", () => {
    const same = Object.entries(EN).filter(([k, v]) => other[k] === v && /[a-z]{4,}/.test(v)).map(([k]) => k);
    expect(same).toEqual(["export.md"]);
  });
  it("keeps accounting ratios in Latin script", () => {
    for (const [key, word] of [["calc.pe", "P/E"], ["calc.pb", "P/B"], ["calc.ev_ebitda", "EV/EBITDA"], ["calc.roe", "ROE"], ["calc.roce", "ROCE"], ["calc.eps", "EPS"]] as const) expect(other[key]).toContain(word);
  });
});

it.each([["en", en], ["hi", hi], ["te", te]])("%s messages all parse as ICU", (locale, messages) => {
  const errors: string[] = [];
  const t = createTranslator({ locale, messages, onError: (e) => { errors.push(e.message); } });
  for (const [k, v] of Object.entries(flat(messages as Tree))) t(k as never, Object.fromEntries(placeholders(v).map((p) => [p, 2])) as never);
  expect(errors).toEqual([]);
});

it("defines every literal key used in the interface", () => {
  const missing = new Set<string>();
  for (const file of [...sources("components"), ...sources("app")]) {
    const code = readFileSync(file, "utf8");
    for (const m of code.matchAll(/\bt\(\s*"([\w-]+(?:\.[\w-]+)+)"/g)) if (m[1] && !(m[1] in EN)) missing.add(m[1]);
  }
  expect([...missing]).toEqual([]);
});
