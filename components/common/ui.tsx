"use client";
import { cn } from "cn";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, FlaskConical, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { useT } from "@/lib/hooks/i18n";
import { spring } from "@/lib/motion/tokens";

export function SampleBadge({ className }: { className?: string }) {
  const t = useT();
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-sm border border-warning px-2 py-0.5 text-xs font-medium text-warning", className)}>
      <FlaskConical className="size-3.5 shrink-0" aria-hidden />{t("common.sampleBadge")}
    </span>
  );
}

export function Notice({ tone = "info", title, children, action }: { tone?: "info" | "warning" | "negative"; title?: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={cn("flex flex-wrap items-start gap-3 rounded-lg border bg-surface p-4 text-sm", tone === "warning" && "border-warning", tone === "negative" && "border-negative")} role={tone === "negative" ? "alert" : undefined}>
      {tone !== "info" && <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", tone === "warning" ? "text-warning" : "text-negative")} aria-hidden />}
      <div className="min-w-0 flex-1 space-y-1">{title && <p className="font-medium">{title}</p>}{children && <div className="text-muted-foreground">{children}</div>}</div>
      {action}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, body, children }: { icon: LucideIcon; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border border-dashed p-6 md:p-10">
      <Icon className="size-7 text-brand-text" aria-hidden strokeWidth={1.5} />
      <div className="max-w-xl space-y-1.5"><h2 className="text-lg font-semibold">{title}</h2><p className="text-muted-foreground">{body}</p></div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-background-2", className)} aria-hidden />;
}
export function PageSkeleton() {
  const t = useT();
  return (
    <div className="space-y-6" role="status" aria-label={t("common.loading")}>
      <Skeleton className="h-16 w-full max-w-lg" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-44" />)}</div>
      <Skeleton className="h-80" />
    </div>
  );
}

export function Segmented<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: { value: V; label: string; disabled?: boolean }[]; onChange: (v: V) => void }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-md border bg-background-2 p-0.5">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value} type="button" role="radio" aria-checked={on} disabled={o.disabled} tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
              if (!step) return;
              e.preventDefault();
              for (let n = 1; n <= options.length; n++) {
                const j = (i + step * n + options.length * n) % options.length;
                if (options[j].disabled) continue;
                onChange(options[j].value);
                (e.currentTarget.parentElement?.children[j] as HTMLElement | undefined)?.focus();
                break;
              }
            }}
            className={cn("relative min-h-11 px-3 text-sm whitespace-nowrap disabled:opacity-45 md:min-h-9", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {on && <motion.span layoutId={id} transition={spring.ui} className="absolute inset-0 rounded-sm border bg-surface" />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (p: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {children({ id, ...(note ? { "aria-describedby": `${id}-n` } : {}), ...(error ? { "aria-invalid": true } : {}) })}
      {note && <p id={`${id}-n`} className={cn("text-xs", error ? "text-negative" : "text-muted-foreground")}>{note}</p>}
    </div>
  );
}
const control = "h-11 w-full min-w-0 rounded-md border bg-surface px-3 text-sm md:h-10 aria-invalid:border-negative disabled:opacity-50";
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(control, className)} {...p} />;
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(control, "pr-8", className)} {...p} />;

export function Change({ value, text, neutral }: { value: number; text: string; neutral?: boolean }) {
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return <span className={cn("num inline-flex items-center gap-0.5 text-sm", neutral ? "text-foreground" : up ? "text-positive" : "text-negative")}><Icon className="size-4" aria-hidden />{up && value > 0 ? "+" : ""}{text}</span>;
}

export function PageHeader({ title, intro, children }: { title: string; intro?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl space-y-1.5"><h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>{intro && <p className="text-muted-foreground">{intro}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
