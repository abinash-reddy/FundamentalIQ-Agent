import { isInstant, type Dataset, type Fact, type MetricKey } from "./types";

export type IssueLevel = "pass" | "warning" | "block";
export type IssueCode =
  | "balance_ok" | "balance_mismatch" | "quarters_ok" | "quarters_mismatch" | "unit_jump" | "scale_jump"
  | "duplicate" | "mixed_currency" | "stale_data" | "no_facts" | "per_share_history";
export type Issue = { level: IssueLevel; code: IssueCode; params: Record<string, string | number> };

const BALANCE_TOLERANCE = 0.005;
const QUARTER_TOLERANCE = 0.01;
const STALE_MONTHS = 18;

export function validateDataset(ds: Dataset, now = new Date()): Issue[] {
  const issues: Issue[] = [];
  const facts = ds.facts.filter((f) => f.value !== null);
  if (!facts.length) return [{ level: "block", code: "no_facts", params: {} }];

  const currencies = [...new Set(facts.map((f) => f.currency))];
  if (currencies.length > 1) issues.push({ level: "block", code: "mixed_currency", params: { list: currencies.join(", ") } });

  const seen = new Map<string, Fact>();
  for (const f of ds.facts) {
    const other = seen.get(f.id);
    if (other && other.value !== f.value) issues.push({ level: "block", code: "duplicate", params: { metric: f.metric, period: f.period.label } });
    seen.set(f.id, f);
  }

  for (const basis of ["consolidated", "standalone"] as const) {
    const at = new Map(facts.filter((f) => f.basis === basis).map((f) => [`${f.metric}|${f.period.label}`, f]));
    const val = (m: MetricKey, l: string) => at.get(`${m}|${l}`)?.value ?? null;
    const labels = [...new Set([...at.values()].map((f) => f.period.label))];

    for (const l of labels) {
      const a = val("totalAssets", l), li = val("totalLiabilities", l), e = val("equityOwners", l);
      if (a === null || li === null || e === null) continue;
      const diff = Math.abs(a - li - e - (val("nonControllingInterest", l) ?? 0));
      const ok = diff <= Math.abs(a) * BALANCE_TOLERANCE;
      issues.push({ level: ok ? "pass" : "warning", code: ok ? "balance_ok" : "balance_mismatch", params: { period: l, percent: a ? Number(((diff / Math.abs(a)) * 100).toFixed(2)) : 0 } });
    }

    for (const l of labels.filter((x) => /^FY\d{4}$/.test(x)))
      for (const m of ["revenue", "netProfit"] as const) {
        const q = [1, 2, 3, 4].map((n) => val(m, `Q${n}${l}`));
        const y = val(m, l);
        if (y === null || q.some((x) => x === null)) continue;
        const ok = Math.abs((q as number[]).reduce((s, x) => s + x, 0) - y) <= Math.max(Math.abs(y), 1) * QUARTER_TOLERANCE;
        issues.push({ level: ok ? "pass" : "warning", code: ok ? "quarters_ok" : "quarters_mismatch", params: { metric: m, period: l } });
      }

    // A lakh/crore or crore/rupee slip shows up as an impossible change between neighbouring periods.
    for (const m of ["revenue", "totalAssets", "netInterestIncome", "sharesOutstanding"] as const)
      for (const type of ["annual", "quarter"] as const) {
        const series = [...at.values()]
          .filter((f) => f.metric === m && (type === "annual" ? /^FY/ : /^Q/).test(f.period.label) && (f.value as number) > 0)
          .sort((x, y) => x.period.end.localeCompare(y.period.end));
        for (let i = 1; i < series.length; i++) {
          const r = (series[i].value as number) / (series[i - 1].value as number);
          const jump = Math.max(r, 1 / r);
          if (jump >= 50) issues.push({ level: "block", code: "scale_jump", params: { metric: m, from: series[i - 1].period.label, to: series[i].period.label, times: Math.round(jump) } });
          else if (jump >= 8) issues.push({ level: "warning", code: "unit_jump", params: { metric: m, from: series[i - 1].period.label, to: series[i].period.label, times: Math.round(jump) } });
          else if (m === "sharesOutstanding" && jump >= 1.4) issues.push({ level: "warning", code: "per_share_history", params: { from: series[i - 1].period.label, to: series[i].period.label } });
        }
      }
  }

  const latest = facts.filter((f) => !isInstant(f.metric)).map((f) => f.period.end).sort().at(-1);
  if (latest && !ds.company.isSample && (now.getTime() - Date.parse(latest)) / (86_400_000 * 30.44) > STALE_MONTHS)
    issues.push({ level: "warning", code: "stale_data", params: { date: latest } });
  return issues;
}

/** Newer figures replace older ones; the older source is remembered in the locator so both stay visible. */
export function mergeFacts(existing: Fact[], incoming: Fact[]): { facts: Fact[]; restated: number } {
  const map = new Map(existing.map((f) => [f.id, f]));
  let restated = 0;
  for (const f of incoming) {
    const old = map.get(f.id);
    if (old && old.value !== null && f.value === null) continue;
    if (old && old.value !== null && old.value !== f.value) {
      restated++;
      const note = `replaces ${old.value} from ${old.source.document}`;
      map.set(f.id, { ...f, source: { ...f.source, locator: [f.source.locator, note].filter(Boolean).join("; ").slice(0, 240) } });
    } else map.set(f.id, f);
  }
  return { facts: [...map.values()], restated };
}
