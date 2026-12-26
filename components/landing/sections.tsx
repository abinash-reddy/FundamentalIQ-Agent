"use client";
import { cn } from "cn";
import { AlertTriangle, ArrowRight, BadgeCheck, Calculator, FileQuestion, Sparkles } from "lucide-react";
import { motion, useScroll, useSpring } from "motion/react";
import { Activity, useEffect, useRef, useState, type ReactNode } from "react";
import { Waterfall } from "@/components/charts/waterfall";
import { companyHref, CompanySearch } from "@/components/common/company-search";
import { SampleBadge } from "@/components/common/ui";
import { HeroScene } from "@/components/three/hero-scene";
import { StackDiagram } from "@/components/three/stack-diagram";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { DIRECTORY, EXAMPLE_SYMBOLS } from "@/data/directory/companies";
import { Link } from "@/i18n/navigation";
import type { LandingData } from "@/lib/landing-data";
import { useT } from "@/lib/hooks/i18n";
import { duration, ease, spring, stagger } from "@/lib/motion/tokens";
import { useReveal } from "@/lib/motion/use-reveal";

type P = { d: LandingData };
const wrap = "mx-auto w-full max-w-[84rem] px-5 md:px-10";
const now = { duration: 0 };

function Heading({ id, title, body, className }: { id: string; title: string; body: string; className?: string }) {
  return <div className={cn("max-w-xl", className)}><h2 id={id} className="font-serif text-3xl leading-[1.15] tracking-tight md:text-[2.75rem]">{title}</h2><p className="mt-4 text-lg leading-relaxed text-muted-foreground">{body}</p></div>;
}
function Exhibit({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return <div className={cn("min-w-0 rounded-lg border bg-surface p-5 md:p-7", className)}><div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b pb-3"><p className="text-sm font-medium">{title}</p><SampleBadge /></div>{children}</div>;
}

/** Hero, search and statements share one sticky canvas on wide screens; the sheets separate as the third part arrives. */
export function Opening({ d }: P) {
  const t = useT();
  const health = useRef<HTMLElement>(null);
  const { ref: searchRef, phase: searchPhase, shown: searchShown } = useReveal();
  const { ref: layersRef, phase: layersPhase, shown: layersShown } = useReveal();
  const [typed, setTyped] = useState<string | null>(null);
  const ticker = "DEMO-FORGE";
  useEffect(() => {
    if (searchPhase !== "shown") return;
    let i = 0;
    const id = setInterval(() => { i++; setTyped(ticker.slice(0, i)); if (i >= ticker.length) clearInterval(id); }, 55);
    return () => clearInterval(id);
  }, [searchPhase]);
  const names = [t("statement.income"), t("statement.balance"), t("statement.cash")] as [string, string, string];
  return (
    <div className={cn(wrap, "grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-x-6")}>
      <section className="flex flex-col justify-center pt-28 pb-2 lg:min-h-dvh lg:py-28" aria-labelledby="hero">
        <h1 id="hero" className="font-serif text-[2.6rem] leading-[1.08] tracking-tight sm:text-6xl xl:text-[4.6rem] [:lang(hi)_&]:leading-[1.3] [:lang(te)_&]:text-[2.1rem] [:lang(te)_&]:leading-[1.4] sm:[:lang(te)_&]:text-5xl">
          <span className="block overflow-hidden pb-1"><span className="hero-line block">{t("hero.line1")}</span></span>
          <span className="block overflow-hidden pb-2"><span className="hero-line hero-line-2 block text-brand-text">{t("hero.line2")}</span></span>
        </h1>
        <p className="hero-rise mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground md:text-xl">{t("hero.description")}</p>
        <div className="hero-rise mt-8 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/companies">{t("hero.primary")}<ArrowRight aria-hidden /></Link></Button><Button asChild size="lg" variant="outline"><a href="#discover">{t("hero.secondary")}</a></Button></div>
      </section>
      <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1"><HeroScene className="h-[20rem] sm:h-[26rem] lg:sticky lg:top-0 lg:h-dvh" label={t("hero.scene")} words={[t("fact.revenue"), t("fact.netProfit"), t("section.cashFlow"), t("hero.wordMargin"), t("section.valuation")]} layers={names} healthRef={health} /></div>
      <section id="discover" className="flex flex-col justify-center py-16 lg:min-h-[80dvh]" aria-labelledby="h-search">
        <Heading id="h-search" title={t("land.searchTitle")} body={t("land.searchBody")} />
        <motion.div ref={searchRef} className="mt-7 max-w-xl origin-left" initial={false} animate={{ scaleX: searchShown ? 1 : 0.86 }} transition={searchPhase === "shown" ? spring.panel : now}><CompanySearch size="lg" /></motion.div>
        <div className="mt-5 max-w-xl"><p className="text-sm text-muted-foreground">{t("search.examples")}</p>
          <ul className="mt-2 flex flex-wrap gap-2">{EXAMPLE_SYMBOLS.map((s, i) => { const c = DIRECTORY.find((x) => x.symbol === s)!; return <motion.li key={s} initial={false} animate={{ opacity: searchShown ? 1 : 0, y: searchShown ? 0 : 8 }} transition={searchPhase === "shown" ? { delay: i * stagger.base, duration: duration.base, ease: ease.out } : now}><Link href={companyHref(s)} className="inline-flex min-h-11 items-center rounded-md border px-3 text-sm hover:bg-background-2">{c.name}</Link></motion.li>; })}</ul>
          <p className="mt-4 flex flex-wrap items-center gap-3 text-sm"><Link href={companyHref(ticker)} className="num inline-flex min-h-11 items-center underline decoration-brand-text underline-offset-4" aria-label={`${ticker}: ${d.name}`}><span className="inline-block min-w-[10ch]">{searchPhase === "hidden" ? "\u00a0" : (searchPhase === "static" ? ticker : (typed ?? ""))}</span></Link><SampleBadge /></p></div>
      </section>
      <section id="health" ref={health} className="flex flex-col justify-center py-16 lg:min-h-dvh" aria-labelledby="h-health">
        <Heading id="h-health" title={t("land.healthTitle")} body={t("land.healthBody")} />
        <StackDiagram className="mx-auto mt-6 h-72 lg:hidden" spread={layersShown ? 1 : 0} animated={layersPhase === "shown"} ring={false} />
        <div ref={layersRef} className="mt-8 max-w-xl">
          <ol className="divide-y border-y">{names.map((n, i) => <motion.li key={n} initial={false} animate={{ opacity: layersShown ? 1 : 0, x: layersShown ? 0 : 24 }} transition={layersPhase === "shown" ? { delay: i * stagger.loose, duration: duration.slow, ease: ease.out } : now} className="flex gap-5 py-4"><span className="mt-2 h-1 w-8 shrink-0 bg-brand" aria-hidden /><span><span className="block font-medium">{n}</span><span className="text-sm text-muted-foreground">{t(`statement.note${i + 1}`)}</span></span></motion.li>)}</ol>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4">{d.cards.map((c) => <div key={c.label}><dt className="text-sm text-muted-foreground">{c.label}</dt><dd className="num text-lg">{c.text}</dd></div>)}</dl>
          <p className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><SampleBadge />{d.name} · {d.period}</p>
        </div>
      </section>
    </div>
  );
}

function RevenueProfit({ d }: P) {
  const t = useT();
  const { ref, phase, shown } = useReveal();
  const max = Math.max(...d.revenue.map((r) => r.value));
  const min = Math.min(0, ...d.profit.map((r) => r.value));
  const x = (i: number) => 40 + i * 180, y = (v: number) => 250 - ((v - min) / (max - min)) * 215;
  const path = (l: { value: number }[]) => l.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.value)}`).join(" ");
  const go = (delay: number, len: number = duration.cinematic) => (phase === "shown" ? { delay, duration: len, ease: ease.inOut } : now);
  return (
    <section id="revenue" className="border-t bg-background-2 py-20 md:py-28" aria-labelledby="h-rev">
      <div className={wrap}>
        <Heading id="h-rev" title={t("land.revenueTitle")} body={t("land.revenueBody")} className="max-w-2xl" />
        <Exhibit title={`${d.name}, ${d.years[0]} – ${d.period}`} className="mt-10">
          <div ref={ref} className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("charts.revenue")}>
            <svg viewBox="0 0 860 300" className="w-full min-w-[34rem]" role="img" aria-label={d.years.map((p, i) => `${p}: ${t("fact.revenue")} ${d.revenue[i].text}, ${t("fact.netProfit")} ${d.profit[i].text}`).join(". ")}>
              <line x1="20" x2="840" y1={y(0)} y2={y(0)} stroke="var(--text-muted)" strokeWidth="1" />
              <motion.path d={`${path(d.revenue)} L${x(4)} ${y(0)} L${x(0)} ${y(0)} Z`} fill="var(--chart-1)" initial={false} animate={{ opacity: shown ? 0.12 : 0 }} transition={go(duration.cinematic, duration.slow)} />
              <motion.path d={path(d.revenue)} fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinejoin="round" initial={false} animate={{ pathLength: shown ? 1 : 0 }} transition={go(0)} />
              <motion.path d={path(d.profit)} fill="none" stroke="var(--chart-2)" strokeWidth="2.5" strokeLinejoin="round" initial={false} animate={{ pathLength: shown ? 1 : 0 }} transition={go(0.2)} />
              {d.years.map((p, i) => <motion.g key={p} initial={false} animate={{ opacity: shown ? 1 : 0 }} transition={go(duration.cinematic + i * stagger.loose, duration.base)}><circle cx={x(i)} cy={y(d.revenue[i].value)} r="4.5" fill="var(--chart-1)" stroke="var(--surface)" strokeWidth="2" /><circle cx={x(i)} cy={y(d.profit[i].value)} r="4.5" fill="var(--chart-2)" stroke="var(--surface)" strokeWidth="2" /><text x={x(i)} y={y(d.revenue[i].value) - 14} textAnchor={i === 0 ? "start" : "middle"} dx={i === 0 ? -20 : 0} fontSize="13" fill="var(--text)" className="num">{i === 0 || i === 4 ? d.revenue[i].text : ""}</text></motion.g>)}
              {d.years.map((p, i) => <text key={p} x={x(i)} y="288" textAnchor="middle" fontSize="13" fill="var(--text-muted)">{p}</text>)}
            </svg>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm"><span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-chart-1" aria-hidden />{t("fact.revenue")}</span><span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-chart-2" aria-hidden />{t("fact.netProfit")}</span><span className="sm:ml-auto">{t("calc.revenue_growth")}, {d.period}: <span className="num">{d.growth.text}</span></span></div>
        </Exhibit>
      </div>
    </section>
  );
}

function DebtCash({ d }: P) {
  const t = useT();
  return (
    <section id="cash" className={cn(wrap, "grid items-center gap-12 py-20 md:py-28 lg:grid-cols-[1.15fr_1fr]")} aria-labelledby="h-cash">
      <Exhibit title={`${t("charts.waterfall")}, ${d.period}`} className="order-2 lg:order-1"><Waterfall title={t("charts.waterfall")} steps={[{ label: t("fact.operatingCashFlow"), ...d.cash.ocf }, { label: t("cash.less", { name: t("fact.capex") }), ...d.cash.capex }, { label: t("calc.free_cash_flow"), ...d.cash.fcf, total: true }]} /></Exhibit>
      <Heading id="h-cash" title={t("land.cashTitle")} body={t("land.cashBody")} className="order-1 lg:order-2" />
    </section>
  );
}

function ValuationRing({ d }: P) {
  const t = useT();
  const { ref, phase, shown } = useReveal();
  const [at, setAt] = useState(0);
  const m = d.multiples[at];
  const parts = { pe: ["fact.sharePrice", "calc.eps"], pb: ["calc.market_cap", "fact.equityOwners"], ev_ebitda: ["calc.enterprise_value", "calc.ebitda"] }[m.key];
  const term = (i: number) => ({ initial: phase === "static" ? false : { opacity: 0, y: 8 }, animate: { opacity: shown ? 1 : 0, y: shown ? 0 : 8 }, transition: { delay: i * stagger.loose, duration: duration.base, ease: ease.out } }) as const;
  return (
    <section id="valuation" className="border-t py-20 md:py-28" aria-labelledby="h-val">
      <div className={cn(wrap, "grid items-center gap-12 lg:grid-cols-2")}>
        <Heading id="h-val" title={t("land.valuationTitle")} body={t("land.valuationBody")} />
        <Exhibit title={t("section.valuation")}>
          <div ref={ref} className="grid items-center gap-6 sm:grid-cols-[13rem_1fr]">
            <div className="relative mx-auto size-52">
              <motion.svg viewBox="0 0 200 200" className="size-full" aria-hidden initial={false} animate={{ rotate: at * 120 }} transition={spring.panel}>
                <motion.circle cx="100" cy="100" r="92" fill="none" stroke="var(--gold)" strokeWidth="2" initial={false} animate={{ pathLength: shown ? 1 : 0 }} transition={phase === "shown" ? { duration: duration.cinematic, ease: ease.inOut } : now} />
                {Array.from({ length: 60 }, (_, i) => <line key={i} x1="100" x2="100" y1={12} y2={i % 20 === 0 ? 28 : i % 5 === 0 ? 20 : 16} stroke="var(--gold)" strokeWidth={i % 20 === 0 ? 3 : 1} transform={`rotate(${i * 6} 100 100)`} />)}
              </motion.svg>
              <p className="num absolute inset-0 flex items-center justify-center text-3xl text-gold" aria-live="polite">{m.text}</p>
            </div>
            <div>
              <div role="group" aria-label={t("section.valuation")} className="flex flex-wrap gap-2">{d.multiples.map((x, i) => <Button key={x.key} variant={i === at ? "secondary" : "ghost"} aria-pressed={i === at} onClick={() => setAt(i)} className={cn(i === at && "border-gold")}>{t(`calc.${x.key}`)}</Button>)}</div>
              <div key={m.key} className="mt-6 inline-flex flex-col text-center"><motion.span {...term(1)}>{t(parts[0])}</motion.span><motion.span {...term(2)} className="my-2 h-px bg-foreground" /><motion.span {...term(3)}>{t(parts[1])}</motion.span></div>
              <p className="mt-5 text-sm text-muted-foreground">{t("valuation.limitLow")}</p>
            </div>
          </div>
        </Exhibit>
      </div>
    </section>
  );
}

function Risk({ d }: P) {
  const t = useT();
  const { ref, phase, shown } = useReveal<HTMLUListElement>();
  const rows = [[AlertTriangle, "risk.watch", t("risk.pastLoss", { period: d.risk.loss, value: d.risk.lossValue })], [FileQuestion, "risk.gap", t("land.riskMissing", { period: d.risk.missing })], [BadgeCheck, "risk.clear", t("land.riskCoverage", { value: d.risk.coverage })]] as const;
  return (
    <section id="risk" className="border-t bg-background-2 py-20 md:py-28" aria-labelledby="h-risk">
      <div className={cn(wrap, "grid gap-10 lg:grid-cols-[1fr_1.3fr]")}>
        <Heading id="h-risk" title={t("land.riskTitle")} body={t("land.riskBody")} />
        <div className="min-w-0"><ul ref={ref} className="divide-y border-y">{rows.map(([Icon, tag, text], i) => (
          <motion.li key={tag} initial={false} animate={{ opacity: shown ? 1 : 0, x: shown ? 0 : 28 }} transition={phase === "shown" ? { delay: i * stagger.loose, duration: duration.slow, ease: ease.out } : now} className="flex gap-4 py-5">
            <motion.span initial={false} animate={{ scale: shown ? 1 : 0 }} transition={phase === "shown" ? { ...spring.ui, delay: 0.25 + i * stagger.loose } : now}><Icon className={cn("size-6", i === 0 ? "text-warning" : i === 2 ? "text-positive" : "text-muted-foreground")} strokeWidth={1.6} aria-hidden /></motion.span>
            <span><span className="block text-sm font-medium">{t(tag)}</span><span className="text-muted-foreground">{text}</span></span>
          </motion.li>))}</ul><SampleBadge className="mt-4" /></div>
      </div>
    </section>
  );
}

function AiPreview({ d }: P) {
  const t = useT();
  const { ref, phase, shown } = useReveal();
  let n = 0;
  const chip = (v: string) => { const i = n++; return <motion.span key={i} className="num mx-0.5 inline-block rounded-sm border border-brand-text bg-background-2 px-1.5" initial={false} animate={{ y: shown ? 0 : -70, opacity: shown ? 1 : 0 }} transition={phase === "shown" ? { ...spring.panel, delay: 0.2 + i * 0.16 } : now}>{v}</motion.span>; };
  const fill = (key: string, vals: Record<string, string>) => t(key, Object.fromEntries(Object.keys(vals).map((k) => [k, `\u0001${k}\u0001`]))).split("\u0001").map((p) => (p in vals ? chip(vals[p]) : p));
  return (
    <section id="report" className={cn(wrap, "py-20 md:py-28")} aria-labelledby="h-ai">
      <Heading id="h-ai" title={t("land.aiTitle")} body={t("land.aiBody")} className="max-w-2xl" />
      <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <Exhibit title={t("land.aiExhibit")}><div ref={ref} className="space-y-5 text-lg leading-loose"><p>{fill("land.aiLine1", { value: d.ai.revenue, change: d.ai.growth })}</p><p>{fill("land.aiLine2", { ratio: d.ai.coverage })}</p><p>{fill("land.aiLine3", { cash: d.ai.cash })}</p></div><p className="mt-6 border-t pt-4 text-xs text-muted-foreground">{t("land.aiNote")}</p></Exhibit>
        <dl className="divide-y self-start border-y">{([[BadgeCheck, "verified"], [Calculator, "calculated"], [Sparkles, "interpretation"]] as const).map(([I, k]) => <div key={k} className="py-5"><dt className="flex items-center gap-2.5 font-medium"><I className="size-5 text-brand-text" strokeWidth={1.6} aria-hidden />{t(`report.${k}`)}</dt><dd className="mt-1.5 text-sm text-muted-foreground">{t(`land.layer_${k}`)}</dd></div>)}</dl>
      </div>
    </section>
  );
}

function Method({ d }: P) {
  const t = useT();
  const { ref, phase, shown } = useReveal();
  const step = (i: number, hide: Record<string, number>, show: Record<string, number>) => ({ initial: false as const, animate: shown ? show : hide, transition: phase === "shown" ? { delay: i * 0.35, duration: duration.slow, ease: ease.out } : now });
  return (
    <section id="methodology" className="border-t bg-background-2 py-20 md:py-28" aria-labelledby="h-method">
      <div className={cn(wrap, "grid items-center gap-12 lg:grid-cols-2")}>
        <Exhibit title={`${t("calc.net_margin")}, ${d.period}`} className="order-2 lg:order-1">
          <div ref={ref} className="flex flex-wrap items-center justify-center gap-5 py-6 text-center">
            <div><motion.p {...step(0, { opacity: 0, y: -12 }, { opacity: 1, y: 0 })}><span className="block text-sm text-muted-foreground">{t("fact.netProfit")}</span><span className="num text-xl">{d.margin.profit}</span></motion.p><motion.div {...step(1, { scaleX: 0 }, { scaleX: 1 })} className="my-3 h-0.5 bg-foreground" /><motion.p {...step(2, { opacity: 0, y: 12 }, { opacity: 1, y: 0 })}><span className="num text-xl">{d.margin.revenue}</span><span className="block text-sm text-muted-foreground">{t("fact.revenue")}</span></motion.p></div>
            <motion.p {...step(3, { opacity: 0, x: -12 }, { opacity: 1, x: 0 })} className="num text-3xl text-brand-text"><span className="text-xl text-muted-foreground">× 100 = </span>{d.margin.result}</motion.p>
          </div>
        </Exhibit>
        <div className="order-1 lg:order-2"><Heading id="h-method" title={t("land.methodTitle")} body={t("land.methodBody")} /><Button asChild variant="outline" size="lg" className="mt-6"><Link href="/methodology">{t("land.methodLink")}<ArrowRight aria-hidden /></Link></Button></div>
      </div>
    </section>
  );
}

function How() {
  const t = useT();
  const ref = useRef<HTMLOListElement>(null);
  const { calm } = useReveal();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "end 0.55"] });
  const drawn = useSpring(scrollYProgress, { stiffness: 220, damping: 40 });
  return (
    <section id="how" className={cn(wrap, "py-20 md:py-28")} aria-labelledby="h-how">
      <Heading id="h-how" title={t("land.howTitle")} body={t("land.howBody")} />
      <ol ref={ref} className="relative mt-12 grid gap-9 pl-10 md:grid-cols-5 md:gap-6 md:pt-10 md:pl-0">
        <span aria-hidden className="absolute top-1 bottom-1 left-3 w-px bg-border md:inset-x-0 md:top-3 md:bottom-auto md:left-0 md:h-px md:w-full" />
        <motion.span aria-hidden style={calm ? undefined : { scaleY: drawn }} className="absolute top-1 bottom-1 left-3 w-0.5 origin-top bg-brand md:hidden" />
        <motion.span aria-hidden style={calm ? undefined : { scaleX: drawn }} className="absolute top-3 left-0 hidden h-0.5 w-full origin-left bg-brand md:block" />
        {[1, 2, 3, 4, 5].map((n) => <li key={n} className="relative"><span className="num absolute top-0 -left-10 flex size-6 items-center justify-center rounded-full border bg-background text-xs md:-top-10 md:left-0" aria-hidden>{n}</span><h3 className="font-medium">{t(`how.t${n}`)}</h3><p className="mt-1 text-sm text-muted-foreground">{t(`how.b${n}`)}</p></li>)}
      </ol>
    </section>
  );
}

function Faq() {
  const t = useT();
  return (
    <section id="faq" className="border-t py-20 md:py-28" aria-labelledby="h-faq">
      <div className={cn(wrap, "grid gap-10 lg:grid-cols-[1fr_1.6fr]")}>
        <h2 id="h-faq" className="font-serif text-3xl tracking-tight md:text-[2.75rem]">{t("faq.title")}</h2>
        <Accordion type="single" collapsible className="border-y">{[1, 2, 3, 4, 5, 6].map((n) => <AccordionItem key={n} value={`q${n}`}><AccordionTrigger className="min-h-14 items-center py-4 text-base">{t(`faq.q${n}`)}</AccordionTrigger><AccordionContent className="max-w-2xl pb-5 text-base leading-relaxed text-muted-foreground">{t(`faq.a${n}`)}</AccordionContent></AccordionItem>)}</Accordion>
      </div>
    </section>
  );
}

function Closing() {
  const t = useT();
  const { ref, phase, shown } = useReveal();
  return (
    <section className="border-t bg-background-2" aria-labelledby="h-end">
      <div ref={ref} className={cn(wrap, "grid items-center gap-8 py-16 md:py-20 lg:grid-cols-2")}>
        <div><h2 id="h-end" className="font-serif text-4xl leading-[1.12] tracking-tight md:text-6xl [:lang(te)_&]:text-3xl [:lang(te)_&]:leading-normal md:[:lang(te)_&]:text-5xl">{t("land.endTitle")}</h2><p className="mt-5 max-w-lg text-lg text-muted-foreground">{t("land.endBody")}</p><div className="mt-8 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/workspace">{t("nav.open")}<ArrowRight aria-hidden /></Link></Button><Button asChild size="lg" variant="outline"><Link href={companyHref("DEMO-FORGE")}>{t("noData.sample")}</Link></Button></div></div>
        <StackDiagram className="mx-auto h-80 w-full md:h-[26rem]" spread={shown ? 0 : 1.1} animated={phase === "shown"} />
      </div>
    </section>
  );
}

/** Separate boundaries let React hydrate one section at a time, which keeps the page responsive while it loads. */
export function LandingSections({ d }: P) {
  return (
    <>
      <Opening d={d} />
      {[RevenueProfit, DebtCash, ValuationRing, Risk, AiPreview, Method, How, Faq, Closing].map((Section, i) => <Activity key={i} mode="visible"><Section d={d} /></Activity>)}
    </>
  );
}
