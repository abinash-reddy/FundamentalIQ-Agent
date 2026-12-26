"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DIRECTORY } from "@/data/directory/companies";
import { getSample, SAMPLES } from "@/data/samples";
import { getAll, onChange, StorageError, type StorageErrorCode, type StoreName } from "@/lib/db";
import type { Company, Dataset } from "@/lib/finance/types";
import { METRIC_KEYS } from "@/lib/finance/types";

type Rows<S extends StoreName> = Awaited<ReturnType<typeof getAll<S>>>;
export type Loaded<R> = { rows: R; loading: boolean; error: StorageErrorCode | null; retry: () => void };

export function useRows<S extends StoreName>(store: S): Loaded<Rows<S>> {
  const [state, setState] = useState<{ rows: Rows<S>; loading: boolean; error: StorageErrorCode | null }>({ rows: [] as unknown as Rows<S>, loading: true, error: null });
  const load = useCallback(() => {
    getAll(store).then(
      (rows) => setState({ rows: rows as Rows<S>, loading: false, error: null }),
      (e: unknown) => setState((s) => ({ ...s, loading: false, error: e instanceof StorageError ? e.code : "storage_unavailable" })),
    );
  }, [store]);
  useEffect(() => {
    load();
    return onChange((s) => { if (s === store) load(); });
  }, [store, load]);
  return { ...state, retry: load };
}

export type CompanyRow = Company & { aliases?: string[]; status: "loaded" | "partial" | "none"; dataset: Dataset | null; verifiedOn?: string; identitySource?: string };
const CORE = ["revenue", "netProfit", "totalAssets", "equityOwners"] as const;
const statusOf = (d: Dataset): CompanyRow["status"] => {
  const have = new Set(d.facts.filter((f) => f.value !== null).map((f) => f.metric));
  return have.size === 0 ? "none" : CORE.every((k) => have.has(k)) && have.size >= METRIC_KEYS.length / 4 ? "loaded" : "partial";
};

/** Real companies and fictional samples are always returned as two separate lists. */
export function useCompanies() {
  const { rows, loading, error, retry } = useRows("datasets");
  const real = useMemo<CompanyRow[]>(() => {
    const map = new Map<string, CompanyRow>(DIRECTORY.map((d) => [d.symbol, { symbol: d.symbol, name: d.name, exchange: d.exchange, isin: d.isin, sector: d.sector, profile: d.profile, aliases: d.aliases, isSample: false, currency: "INR", status: "none", dataset: null, verifiedOn: d.verifiedOn, identitySource: d.source }]));
    for (const d of rows) map.set(d.symbol, { ...map.get(d.symbol), ...d.company, status: statusOf(d), dataset: d });
    return [...map.values()];
  }, [rows]);
  return { real, samples: SAMPLE_ROWS, loading, error, retry };
}
const SAMPLE_ROWS: CompanyRow[] = SAMPLES.map((d) => ({ ...d.company, status: "loaded", dataset: d }));

export function useCompany(symbol: string | null) {
  const { real, loading, error, retry } = useCompanies();
  const sample = symbol ? getSample(symbol) : undefined;
  if (sample) return { company: SAMPLE_ROWS.find((s) => s.symbol === symbol) ?? null, loading: false, error: null, retry };
  return { company: real.find((r) => r.symbol === symbol) ?? null, loading, error, retry };
}
