/** Statement sheets stacked into a rising structure; the top sheet carries the result. */
export function LogoMark({ className = "size-8", mono = false }: { className?: string; mono?: boolean }) {
  const main = mono ? "currentColor" : "var(--brand)";
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <path d="M3 27 L13 23 L29 27 L19 31 Z" fill={main} opacity={0.35} />
      <path d="M3 21 L13 17 L29 21 L19 25 Z" fill={main} opacity={0.6} />
      <path d="M3 15 L13 11 L29 15 L19 19 Z" fill={main} />
      <path d="M9 12.2 V8 L13 6.4 V10.6 Z M15 10.8 V4.6 L19 3 V11.8 Z M21 12.6 V1.6 L25 0 V13.6 Z" fill="currentColor" />
    </svg>
  );
}
export function Logo({ mono = false }: { mono?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
      <LogoMark className="size-7" mono={mono} />
      <span className="text-[1.0625rem] font-semibold tracking-tight" translate="no">
        Fundamental<span className={mono ? "" : "text-brand-text"}>IQ</span> AI
      </span>
    </span>
  );
}
