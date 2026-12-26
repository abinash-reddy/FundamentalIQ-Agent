export type Searchable = { symbol: string; name: string; exchange: string; sector: string; isin: string | null; aliases?: string[] };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/&/g, " and ").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** Edit distance with an early exit once the limit is passed. Counts a swap of neighbours as one edit. */
export function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2] + 1);
      cur[j] = v;
      best = Math.min(best, v);
    }
    if (best > limit) return limit + 1;
    before = prev;
    prev = cur;
  }
  return prev[b.length];
}

function score(q: string, c: Searchable): number {
  const symbol = c.symbol.toLowerCase();
  const names = [c.name, ...(c.aliases ?? [])].map(norm);
  if (symbol === q || names.includes(q)) return 100;
  if (symbol.startsWith(q)) return 90;
  if (names.some((n) => n.startsWith(q))) return 85;
  if (c.isin?.toLowerCase() === q) return 95;
  const words = names.flatMap((n) => n.split(" "));
  const tokens = q.split(" ");
  if (tokens.every((t) => words.some((w) => w.startsWith(t)))) return 75;
  if (norm(c.sector).includes(q) || norm(c.exchange) === q) return 50;
  if (q.length < 3) return 0;
  const fuzzy = tokens.every((t) => {
    const lim = t.length >= 7 ? 2 : t.length >= 4 ? 1 : 0;
    return [...words, symbol].some((w) => distance(t, w, lim) <= lim || (w.length > t.length && lim > 0 && distance(t, w.slice(0, t.length), lim) <= lim));
  });
  return fuzzy ? 40 : 0;
}

export function searchCompanies<T extends Searchable>(list: T[], query: string, limit = 8): T[] {
  const q = norm(query);
  if (!q) return [];
  return list
    .map((c) => ({ c, s: score(q, c) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.c.name.localeCompare(b.c.name))
    .slice(0, limit)
    .map((x) => x.c);
}
