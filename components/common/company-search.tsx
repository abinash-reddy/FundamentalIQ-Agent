"use client";
import { cn } from "cn";
import { Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { startTransition, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { searchCompanies } from "@/lib/data/search";
import { put } from "@/lib/db";
import { useCompanies, useRows, type CompanyRow } from "@/lib/hooks/data";
import { useT } from "@/lib/hooks/i18n";
import { duration, ease, stagger } from "@/lib/motion/tokens";
import { SampleBadge } from "./ui";

export const companyHref = (symbol: string) => `/companies/${encodeURIComponent(symbol)}`;
export function StatusTag({ status, sample }: { status: CompanyRow["status"]; sample?: boolean }) {
  const t = useT();
  if (sample) return <SampleBadge />;
  return <span className={cn("rounded-sm border px-2 py-0.5 text-xs whitespace-nowrap", status === "loaded" ? "border-positive text-positive" : status === "partial" ? "border-warning text-warning" : "text-muted-foreground")}>{t(`source.${status}`)}</span>;
}

type Props = { size?: "sm" | "lg"; onPick?: (c: CompanyRow) => void; className?: string };

export function CompanySearch({ size = "sm", onPick, className }: Props) {
  const t = useT();
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { real, samples } = useCompanies();
  const recent = useRows("recent").rows;

  const { items, heading } = useMemo(() => {
    if (q.trim()) return { items: [...searchCompanies(real, q, 6), ...searchCompanies(samples, q, 3)], heading: null };
    const all = [...real, ...samples];
    const seen = [...recent].sort((a, b) => b.at.localeCompare(a.at)).flatMap((r) => all.find((c) => c.symbol === r.symbol) ?? []).slice(0, 4);
    return { items: seen.length ? seen : samples, heading: seen.length ? "search.recent" : "search.samples" };
  }, [q, real, samples, recent]);

  const choose = (c: CompanyRow) => {
    setOpen(false);
    setQ("");
    void put("recent", { symbol: c.symbol, at: new Date().toISOString() }).catch(() => undefined);
    if (onPick) onPick(c);
    else router.push(companyHref(c.symbol));
  };
  const index = Math.min(active, items.length - 1);

  return (
    <div ref={box} className={cn("relative", className)} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <Search className={cn("pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground", size === "lg" ? "size-5" : "size-4")} aria-hidden />
      <input
        role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-label={t("search.label")}
        aria-activedescendant={open && items[index] ? `${id}-${index}` : undefined}
        value={q} placeholder={t("search.placeholder")} autoComplete="off" spellCheck={false} maxLength={80}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => startTransition(() => setOpen(true))} onClick={() => startTransition(() => setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            if (items.length) setActive((index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
          } else if (e.key === "Enter" && open && items[index]) { e.preventDefault(); choose(items[index]); }
          else if (e.key === "Escape") setOpen(false);
        }}
        className={cn("w-full rounded-md border bg-surface text-ellipsis placeholder:text-muted-foreground", size === "lg" ? "h-14 pr-4 pl-12 text-base md:text-lg" : "h-11 pr-3 pl-10 text-sm md:h-10")}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: duration.fast * 0.65, ease: ease.exit } }}
            transition={{ duration: duration.fast, ease: ease.out }}
            className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-96 overflow-y-auto rounded-md border bg-surface shadow-lg"
          >
            {heading && <p className="px-4 pt-3 pb-1 text-xs text-muted-foreground">{t(heading)}</p>}
            <ul role="listbox" id={`${id}-list`} aria-label={t("search.results")}>
              {items.map((c, i) => (
                <motion.li
                  key={c.symbol} id={`${id}-${i}`} role="option" aria-selected={i === index}
                  initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * stagger.tight, duration: duration.fast, ease: ease.out }}
                  onPointerDown={(e) => e.preventDefault()} onClick={() => choose(c)} onPointerMove={() => setActive(i)}
                  className={cn("flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4 py-2", i === index && "bg-background-2")}
                >
                  <span className="min-w-0"><span className="block truncate text-sm font-medium">{c.name}</span><span className="num block truncate text-xs text-muted-foreground">{c.symbol} · {c.exchange}</span></span>
                  <StatusTag status={c.status} sample={c.isSample} />
                </motion.li>
              ))}
            </ul>
            {!items.length && <p className="px-4 py-5 text-sm text-muted-foreground" role="status">{t("search.none")}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
