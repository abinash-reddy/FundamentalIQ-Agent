"use client";
import { motion } from "motion/react";
import { duration, ease, spring, stagger } from "@/lib/motion/tokens";

const SHEETS = [5, 4, 3, 2, 1, 0];
const BARS = [22, 30, 38, 50, 64];
const sheet = (y: number) => `M60 ${190 + y} L200 ${130 + y} L340 ${190 + y} L200 ${250 + y} Z`;

/** The 2D version of the hero scene. `spread` separates the three statements; 0 is the closed report. */
export function StackDiagram({ spread = 0, animated = false, ring = true, className }: { spread?: number; animated?: boolean; ring?: boolean; className?: string }) {
  const move = animated ? spring.panel : { duration: 0 };
  return (
    <svg viewBox="0 0 400 400" className={className} aria-hidden focusable="false">
      <ellipse cx="200" cy="322" rx="150" ry="30" fill="var(--background-2)" />
      {ring && <g fill="none" stroke="var(--gold)"><ellipse cx="200" cy="205" rx="184" ry="78" strokeWidth="1.5" /><ellipse cx="200" cy="205" rx="176" ry="73" strokeWidth="7" strokeDasharray="1.2 9" opacity="0.7" /></g>}
      {SHEETS.map((i) => {
        const layer = Math.floor(i / 2);
        const y = i * 11 + (layer - 1) * spread * 62;
        return (
          <motion.g key={i} initial={false} animate={{ y }} transition={{ ...move, ...(animated ? { delay: (2 - layer) * stagger.base } : {}) }}>
            <path d={sheet(0)} transform="translate(0 5)" fill="color-mix(in srgb, var(--text) 24%, var(--surface))" />
            <path d={sheet(0)} fill={i % 2 ? "color-mix(in srgb, var(--text) 62%, var(--surface))" : "color-mix(in srgb, var(--text) 88%, var(--surface))"} />
            {i % 2 === 0 && [0, 1, 2, 3].map((n) => <path key={n} d={`M${96 + n * 26} ${193 + n * 11} l${74} ${-32}`} stroke="var(--background)" strokeWidth="1.4" opacity="0.35" />)}
          </motion.g>
        );
      })}
      <motion.g initial={false} animate={{ y: -spread * 62 }} transition={move}>
        {BARS.map((h, i) => {
          const x = 150 + i * 27, y = 212 - i * 11.6 + 14;
          return <g key={i}><path d={`M${x} ${y} v${-h} l9 -4 v${h} Z`} fill="var(--brand)" /><path d={`M${x} ${y} v${-h} l-9 -4 v${h} Z`} fill="color-mix(in srgb, var(--brand) 60%, var(--background))" /><path d={`M${x} ${y - h} l9 -4 l-9 -4 l-9 4 Z`} fill="color-mix(in srgb, var(--brand) 70%, white)" /></g>;
        })}
        <motion.path d="M150 190 L177 168 L204 150 L231 125 L258 98" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" initial={false} animate={{ pathLength: 1 }} transition={{ duration: duration.cinematic, ease: ease.out }} />
      </motion.g>
    </svg>
  );
}
