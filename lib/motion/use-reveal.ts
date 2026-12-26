"use client";
import { useInView } from "motion/react";
import { useRef, useSyncExternalStore } from "react";
import { useCalm } from "@/lib/hooks/prefs";

const noop = () => () => {};
/** False on the server and during hydration, so server HTML always shows finished content. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

/**
 * Plays once at 30% visibility. Server HTML shows the finished state, so content stays readable
 * if scripts never run; the start state is applied only after mounting.
 */
export function useReveal<T extends Element = HTMLDivElement>(amount = 0.3) {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { once: true, amount });
  const mounted = useMounted();
  const calm = useCalm();
  const phase = calm || !mounted ? "static" : seen ? "shown" : "hidden";
  return { ref, phase, shown: phase !== "hidden", calm } as const;
}
