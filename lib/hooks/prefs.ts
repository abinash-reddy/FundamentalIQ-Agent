"use client";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { DisplayUnit } from "@/lib/format";

type Prefs = {
  unit: DisplayUnit; reduceMotion: boolean; includeLeases: boolean; lastCompany: string | null; aiConsent: boolean;
  set: (p: Partial<Omit<Prefs, "set">>) => void;
};
/** Small interface choices live in localStorage so they apply before IndexedDB opens. */
export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({ unit: "crore", reduceMotion: false, includeLeases: false, lastCompany: null, aiConsent: false, set: (p) => set(p) }),
    { name: "fiq-prefs", version: 1, storage: createJSONStorage(() => localStorage), partialize: ({ unit, reduceMotion, includeLeases, lastCompany, aiConsent }) => ({ unit, reduceMotion, includeLeases, lastCompany, aiConsent }) },
  ),
);

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (fn: () => void) => { const m = window.matchMedia(query); m.addEventListener("change", fn); return () => m.removeEventListener("change", fn); };
export function useCalm() {
  const system = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
  const chosen = usePrefs((s) => s.reduceMotion);
  return system || chosen;
}
