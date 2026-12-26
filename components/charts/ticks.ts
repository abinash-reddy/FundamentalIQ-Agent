/** Round axis steps (1, 2, 2.5 or 5 times a power of ten) that cover every value. Bars always include zero. */
export function niceTicks(values: number[], withZero: boolean, target = 4): number[] {
  if (!values.length) return [0, 1];
  let lo = Math.min(...values), hi = Math.max(...values);
  if (withZero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (lo === hi) { const pad = Math.abs(lo) * 0.1 || 1; if (!withZero || lo !== 0) lo -= pad; hi += pad; }
  const raw = (hi - lo) / target;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw * 0.999) ?? 10) * power;
  const first = Math.floor(lo / step + 1e-9), last = Math.ceil(hi / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}
