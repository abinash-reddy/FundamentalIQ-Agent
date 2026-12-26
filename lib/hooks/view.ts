"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { FactIndex } from "@/lib/finance/compute";
import type { Basis, Dataset, Period } from "@/lib/finance/types";
import { DISPLAY_UNITS, type DisplayUnit } from "@/lib/format";
import { usePrefs } from "./prefs";

export type View = { mode: "annual" | "quarterly"; basis: Basis; range: "3" | "5" | "all"; unit: DisplayUnit; company: string | null };
const pick = <T extends string>(v: string | null, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

/** The URL is the single source of truth for a view, so any view can be shared or bookmarked. */
export function useView() {
  const params = useSearchParams();
  const prefUnit = usePrefs((s) => s.unit);
  const last = usePrefs((s) => s.lastCompany);
  const company = params.get("company");
  const view = useMemo<View>(() => ({
    mode: pick(params.get("view"), ["annual", "quarterly"], "annual"),
    basis: pick(params.get("basis"), ["consolidated", "standalone"], "consolidated"),
    range: pick(params.get("range"), ["3", "5", "all"], "5"),
    unit: pick(params.get("unit"), DISPLAY_UNITS, prefUnit),
    company: company && /^[A-Z0-9&-]{1,24}$/.test(company) ? company : last,
  }), [params, prefUnit, last, company]);
  const set = useCallback((patch: Partial<Record<"view" | "basis" | "range" | "unit" | "company" | "with" | "year", string | null>>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    const q = next.toString();
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
  }, []);
  return { view, set, params };
}

export function visiblePeriods(ds: Dataset, view: Pick<View, "mode" | "basis" | "range">): Period[] {
  const all = new FactIndex(ds, view.basis).periods(view.mode === "annual" ? "annual" : "quarter");
  if (view.range === "all") return all;
  return all.slice(-(view.mode === "annual" ? Number(view.range) : Number(view.range) === 3 ? 4 : 8));
}
export const hasBasis = (ds: Dataset, b: Basis) => ds.facts.some((f) => f.basis === b && f.value !== null);
