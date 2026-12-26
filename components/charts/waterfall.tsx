"use client";
import { motion } from "motion/react";
import { ease, stagger, duration } from "@/lib/motion/tokens";
import { useReveal } from "@/lib/motion/use-reveal";

export type Step = { label: string; value: number; text: string; total?: boolean };
/** Operating cash flow, less capital expenditure, equals free cash flow. */
export function Waterfall({ steps, title }: { steps: [Step, Step, Step]; title: string }) {
  const { ref, phase } = useReveal<HTMLDivElement>();
  const [ocf, capex, fcf] = steps;
  const max = Math.max(0, ocf.value, fcf.value), min = Math.min(0, ocf.value, fcf.value);
  const span = max - min || 1;
  const bars = [{ ...ocf, from: 0, to: ocf.value }, { ...capex, from: ocf.value, to: fcf.value }, { ...fcf, from: 0, to: fcf.value }];
  const hidden = phase === "hidden";
  return (
    <div ref={ref} role="img" aria-label={`${title}. ${steps.map((s) => `${s.label}: ${s.text}`).join(". ")}`} className="grid grid-cols-3 gap-3 sm:gap-6">
      {bars.map((b, i) => {
        const top = ((max - Math.max(b.from, b.to)) / span) * 100, height = Math.max((Math.abs(b.to - b.from) / span) * 100, 0.6);
        return (
          <div key={b.label} className="flex min-w-0 flex-col justify-end text-center">
            <p className="num text-xs sm:text-sm">{b.text}</p>
            <div className="relative my-2 h-44">
              <span className="absolute inset-x-0 h-px bg-border" style={{ top: `${(max / span) * 100}%` }} />
              <motion.span
                className="absolute inset-x-[18%] rounded-[3px]"
                style={{ top: `${top}%`, height: `${height}%`, background: i === 1 ? "var(--chart-3)" : b.value < 0 ? "var(--negative)" : "var(--chart-1)", originY: i === 1 ? 0 : 1 }}
                initial={false} animate={{ scaleY: hidden ? 0 : 1 }}
                transition={hidden || phase === "static" ? { duration: 0 } : { delay: i * (duration.base + stagger.loose), duration: duration.slow, ease: ease.out }}
              />
            </div>
            <p className="text-xs text-muted-foreground">{b.label}</p>
          </div>
        );
      })}
    </div>
  );
}
