"use client";
import { cn } from "cn";
import { ArrowLeftRight, Banknote, BookOpen, Building2, ChartColumn, FileText, Gauge, LayoutDashboard, Menu, Percent, Scale, Settings, Star, X } from "lucide-react";
import { motion } from "motion/react";
import { startTransition, useState, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Link, usePathname } from "@/i18n/navigation";
import { useT } from "@/lib/hooks/i18n";
import { spring } from "@/lib/motion/tokens";
import { CompanySearch } from "./company-search";
import { LanguageMenu, ThemeMenu } from "./switchers";

const GROUPS = [
  { label: "nav.research", items: [["/workspace", "nav.workspace", LayoutDashboard], ["/companies", "nav.companies", Building2], ["/compare", "nav.compare", ArrowLeftRight]] },
  { label: "nav.analysis", items: [["/revenue", "section.revenue", ChartColumn], ["/profitability", "section.profitability", Percent], ["/debt", "nav.debt", Scale], ["/cash-flow", "section.cashFlow", Banknote], ["/valuation", "section.valuation", Gauge]] },
  { label: "nav.library", items: [["/reports", "nav.reports", FileText], ["/watchlist", "nav.watchlist", Star], ["/methodology", "nav.methodology", BookOpen], ["/settings", "nav.settings", Settings]] },
] as const;

function NavList({ id, onNavigate }: { id: string; onNavigate?: () => void }) {
  const t = useT();
  const path = usePathname();
  return (
    <nav aria-label={t("nav.main")} className="space-y-5">
      {GROUPS.map((g) => (
        <div key={g.label}>
          <p className="px-3 pb-1 text-xs text-muted-foreground">{t(g.label)}</p>
          <ul>
            {g.items.map(([href, label, Icon]) => {
              const on = path === href || path.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link href={href} onClick={onNavigate} aria-current={on ? "page" : undefined} className={cn("relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm md:min-h-9", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                    {on && <motion.span layoutId={`nav-${id}`} transition={spring.ui} className="absolute inset-0 rounded-md bg-surface" />}
                    <Icon className={cn("relative size-4 shrink-0", on && "text-brand-text")} aria-hidden /><span className="relative">{t(label)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 rounded-md bg-primary p-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2">{t("nav.skip")}</a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-7 overflow-y-auto border-r bg-background-2 px-3 py-5 lg:flex" style={{ viewTransitionName: "app-nav" }}>
        <Link href="/" className="px-3" aria-label={t("nav.home")}><Logo /></Link>
        <NavList id="side" />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b bg-background" style={{ viewTransitionName: "app-bar" }}>
          <div className="flex h-16 items-center gap-1.5 px-4 md:px-8">
            <Sheet open={open} onOpenChange={(o) => startTransition(() => setOpen(o))}>
              <SheetTrigger asChild><Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label={t("nav.openMenu")}><Menu aria-hidden /></Button></SheetTrigger>
              <SheetContent side="left" showCloseButton={false} className="w-72 overflow-y-auto bg-background-2 px-3 py-4">
                <div className="flex items-center justify-between pl-3"><SheetTitle><Logo /></SheetTitle><Button variant="ghost" size="icon" aria-label={t("nav.closeMenu")} onClick={() => setOpen(false)}><X aria-hidden /></Button></div>
                <SheetDescription className="sr-only">{t("nav.main")}</SheetDescription>
                <NavList id="sheet" onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
            <CompanySearch className="min-w-0 flex-1 md:max-w-md" />
            <div className="ml-auto flex items-center"><LanguageMenu /><ThemeMenu /></div>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 outline-none md:px-8 md:py-9">{children}</main>
        <footer className="border-t px-4 py-6 text-xs leading-relaxed text-muted-foreground md:px-8"><p className="max-w-4xl">{t("common.disclaimer")}</p></footer>
      </div>
    </div>
  );
}
