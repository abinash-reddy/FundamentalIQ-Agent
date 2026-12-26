"use client";
import { cn } from "cn";
import { Table2, ChartColumn } from "lucide-react";
import { useId, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/hooks/i18n";
import { useCalm } from "@/lib/hooks/prefs";
import { duration } from "@/lib/motion/tokens";
import { useMounted } from "@/lib/motion/use-reveal";
import { niceTicks } from "./ticks";

export type ChartCell = { value: number | null; text: string };
export type ChartSeries = { key: string; label: string; color: "chart-1" | "chart-2" | "chart-3" | "gold"; cells: ChartCell[] };
type Props = { title: string; subtitle: string; kind: "bar" | "line"; periods: string[]; series: ChartSeries[]; axis: (v: number) => string; source: string; sample?: boolean };

export function FinChart({ title, subtitle, kind, periods, series, axis, source, sample }: Props) {
  const t = useT();
  const calm = useCalm();
  const mounted = useMounted();
  const id = useId();
  const [table, setTable] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const rows = periods.map((p, i) => ({ p, ...Object.fromEntries(series.map((s) => [s.key, s.cells[i]?.value ?? null])) }));
  const any = series.some((s) => s.cells.some((c) => c.value !== null));
  const ticks = niceTicks(series.flatMap((s) => s.cells.flatMap((c) => (c.value === null ? [] : [c.value]))), kind === "bar");
  const gaps = periods.filter((_, i) => series.some((s) => s.cells[i]?.value === null));
  const summary = series.map((s) => {
    const have = s.cells.flatMap((c, i) => (c.value === null ? [] : [{ ...c, p: periods[i] }]));
    if (!have.length) return t("chart.noneFor", { name: s.label });
    const a = have[0], b = have[have.length - 1];
    if (have.length === 1) return t("chart.single", { name: s.label, value: b.text, period: b.p });
    return t(b.value! > a.value! ? "chart.rose" : b.value! < a.value! ? "chart.fell" : "chart.flat", { name: s.label, from: a.text, start: a.p, to: b.text, end: b.p });
  }).join(" ");
  const anim = { isAnimationActive: !calm, animationDuration: (drawn ? duration.base : duration.draw) * 1000, animationEasing: "ease-out" as const, onAnimationEnd: () => setDrawn(true) };

  return (
    <figure className="flex min-w-0 flex-col rounded-lg border bg-surface p-4 md:p-5" aria-labelledby={`${id}-t`} aria-describedby={`${id}-s`}>
      <div className="flex items-start justify-between gap-3">
        <figcaption><h3 id={`${id}-t`} className="font-medium">{title}</h3><p className="text-xs text-muted-foreground">{subtitle}</p></figcaption>
        <Button variant="ghost" size="sm" className="no-print shrink-0" onClick={() => setTable(!table)} aria-pressed={table}>{table ? <ChartColumn aria-hidden /> : <Table2 aria-hidden />}{t(table ? "chart.showChart" : "chart.showTable")}</Button>
      </div>
      {series.length > 1 && !table && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">{series.map((s) => <li key={s.key} className="flex items-center gap-1.5"><span className={kind === "bar" ? "size-2.5 rounded-[2px]" : "h-0.5 w-4"} style={{ background: `var(--${s.color})` }} aria-hidden />{s.label}</li>)}</ul>
      )}
      {table ? (
        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th scope="col" className="py-2 pr-4 font-normal">{t("table.period")}</th>{series.map((s) => <th key={s.key} scope="col" className="px-3 py-2 text-right font-normal">{s.label}</th>)}</tr></thead>
            <tbody>{periods.map((p, i) => <tr key={p} className="border-b last:border-0"><th scope="row" className="py-2 pr-4 text-left font-normal whitespace-nowrap">{p}</th>{series.map((s) => <td key={s.key} className={cn("num px-3 py-2 text-right whitespace-nowrap", s.cells[i]?.value === null && "text-muted-foreground")}>{s.cells[i]?.text}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : !any ? (
        <p className="flex h-60 items-center text-sm text-muted-foreground">{t("chart.empty")}</p>
      ) : (
        <div className="mt-3 h-60" data-testid="chart">
          {mounted && (
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 240 }}>
              <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="28%" accessibilityLayer title={title}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="p" tickLine={false} axisLine={false} tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickMargin={8} minTickGap={6} />
                <YAxis width={58} tickLine={false} axisLine={false} tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickFormatter={axis} ticks={ticks} interval={0} domain={[ticks[0], ticks[ticks.length - 1]]} />
                <ReferenceLine y={0} stroke="var(--text-muted)" strokeWidth={1} />
                <Tooltip
                  isAnimationActive={false} cursor={kind === "bar" ? { fill: "var(--background-2)", opacity: 0.6 } : { stroke: "var(--text-muted)" }}
                  content={({ active, label }) => {
                    const i = periods.indexOf(String(label));
                    if (!active || i < 0) return null;
                    return (
                      <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-lg"><p className="mb-1 text-muted-foreground">{label}</p>
                        {series.map((s) => <p key={s.key} className="flex items-center justify-between gap-4"><span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: `var(--${s.color})` }} />{s.label}</span><span className="num">{s.cells[i].text}</span></p>)}
                      </div>
                    );
                  }}
                />
                {series.map((s) => kind === "bar"
                  ? <Bar key={s.key} dataKey={s.key} name={s.label} fill={`var(--${s.color})`} maxBarSize={24} radius={[4, 4, 0, 0]} {...anim} />
                  : <Line key={s.key} dataKey={s.key} name={s.label} type="linear" connectNulls={false} stroke={`var(--${s.color})`} strokeWidth={2} dot={{ r: 4, fill: `var(--${s.color})`, stroke: "var(--surface)", strokeWidth: 2 }} activeDot={{ r: 5 }} {...anim} />)}
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
      <p id={`${id}-s`} className="mt-3 text-xs text-muted-foreground">{summary}{gaps.length ? ` ${t("chart.gaps", { list: gaps.join(", ") })}` : ""}</p>
      <p className="mt-1 text-xs text-muted-foreground">{t("table.source")}: {source}{sample ? ` · ${t("common.sampleBadge")}` : ""}</p>
    </figure>
  );
}
