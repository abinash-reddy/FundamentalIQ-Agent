"use client";
import type { Ctx } from "@/components/workspace/context";
import { CardGrid, MetricCard } from "@/components/workspace/metrics";

export function OverviewCards({ c }: { c: Ctx }) {
  if (!c.labels.length) return null;
  return (
    <CardGrid>
      <MetricCard c={c} fact="revenue" /><MetricCard c={c} calc="revenue_growth" /><MetricCard c={c} fact="netProfit" /><MetricCard c={c} calc="net_margin" />
      {c.bank ? <><MetricCard c={c} fact="netInterestIncome" /><MetricCard c={c} calc="roe" /><MetricCard c={c} fact="grossNpa" /><MetricCard c={c} fact="capitalAdequacy" /></>
        : <><MetricCard c={c} calc="total_debt" /><MetricCard c={c} calc="debt_to_equity" /><MetricCard c={c} fact="operatingCashFlow" /><MetricCard c={c} calc="free_cash_flow" /></>}
    </CardGrid>
  );
}
