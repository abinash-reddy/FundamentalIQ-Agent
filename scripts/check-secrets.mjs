// Fails if the Gemini key, or even its variable name, reached the files that browsers download.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = ".next/static";
if (!existsSync(root)) { console.error("Run the build first."); process.exit(1); }
try { process.loadEnvFile(".env.local"); } catch { /* no local environment file */ }
const needles = [["GEMINI_API_KEY", "variable name"]];
const key = process.env.GEMINI_API_KEY?.trim();
if (key) needles.push([key, "key value"]);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(root);
const bad = [];
for (const f of files) { const s = readFileSync(f, "utf8"); for (const [n, what] of needles) if (s.includes(n)) bad.push(`${what}: ${f}`); }
if (files.some((f) => f.endsWith(".map"))) bad.push("source maps are present");
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
console.log(`Secret check passed: ${files.length} client files, ${key ? "key value and " : "no key set, so only the "}variable name searched, no source maps.`);
