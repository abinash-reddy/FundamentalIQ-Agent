import type { Scale } from "./types";

export const SCALE_FACTOR: Record<Scale, number> = {
  units: 1, thousand: 1e3, lakh: 1e5, million: 1e6, crore: 1e7,
};

/** Converts once, at import. Rounds away binary noise such as 1.1 * 1e7. */
export function toUnits(value: number, scale: Scale): number {
  const v = value * SCALE_FACTOR[scale];
  return Number.isInteger(v) ? v : Number(v.toPrecision(15));
}
export const fromUnits = (value: number, scale: Scale) => value / SCALE_FACTOR[scale];
