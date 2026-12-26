/** Decorative trend; the values themselves are always given as text next to it. */
export function Spark({ values, className = "h-9 w-full" }: { values: (number | null)[]; className?: string }) {
  const ok = values.filter((v): v is number => v !== null);
  if (ok.length < 2) return <div className={className} aria-hidden />;
  const max = Math.max(0, ...ok), min = Math.min(0, ...ok);
  const span = max - min || 1;
  const w = 100 / values.length;
  const zero = (max / span) * 34 + 1;
  return (
    <svg viewBox="0 0 100 36" preserveAspectRatio="none" className={className} aria-hidden>
      {values.map((v, i) => {
        if (v === null) return null;
        const h = Math.max((Math.abs(v) / span) * 34, 0.8);
        return <rect key={i} x={i * w + w * 0.18} width={w * 0.64} y={v >= 0 ? zero - h : zero} height={h} fill={v < 0 ? "var(--negative)" : i === values.length - 1 ? "var(--chart-1)" : "color-mix(in srgb, var(--text-muted) 45%, transparent)"} />;
      })}
      <line x1="0" x2="100" y1={zero} y2={zero} stroke="var(--border)" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
