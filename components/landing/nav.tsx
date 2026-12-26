"use client";
import { cn } from "cn";
import { Menu, X } from "lucide-react";
import { startTransition, useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { LanguageMenu, ThemeMenu } from "@/components/common/switchers";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { useT } from "@/lib/hooks/i18n";

const LINKS = [["#discover", "nav.discover"], ["#health", "nav.analysis"], ["#methodology", "nav.methodology"], ["#report", "nav.features"], ["#faq", "nav.faq"]] as const;

export function LandingNav() {
  const t = useT();
  const [tight, setTight] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setTight(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color] duration-200", tight ? "bg-background" : "border-transparent")}>
      <a href="#main" className="sr-only z-50 rounded-md bg-primary p-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2">{t("nav.skip")}</a>
      <div className={cn("mx-auto flex max-w-[84rem] items-center gap-1 px-5 transition-[height] duration-200 md:px-10", tight ? "h-16" : "h-20")}>
        <Link href="/" className="mr-auto xl:mr-8" aria-label={t("nav.home")}><Logo /></Link>
        <nav aria-label={t("nav.main")} className="mr-auto hidden items-center gap-1 xl:flex">{LINKS.map(([h, k]) => <a key={h} href={h} className="inline-flex min-h-11 items-center px-3 text-sm text-muted-foreground hover:text-foreground">{t(k)}</a>)}</nav>
        <div className="hidden items-center sm:flex"><LanguageMenu /><ThemeMenu /></div>
        <Button asChild className="ml-2 hidden md:inline-flex"><Link href="/workspace">{t("nav.open")}</Link></Button>
        <Sheet open={open} onOpenChange={(o) => startTransition(() => setOpen(o))}>
          <SheetTrigger asChild><Button variant="ghost" size="icon" className="xl:hidden" aria-label={t("nav.openMenu")}><Menu aria-hidden /></Button></SheetTrigger>
          <SheetContent side="right" showCloseButton={false} className="gap-0 overflow-y-auto bg-background p-5 data-[side=right]:w-full data-[side=right]:sm:max-w-none">
            <div className="flex items-center justify-between"><SheetTitle><Logo /></SheetTitle><Button variant="ghost" size="icon" aria-label={t("nav.closeMenu")} onClick={() => setOpen(false)}><X aria-hidden /></Button></div>
            <SheetDescription className="sr-only">{t("nav.main")}</SheetDescription>
            <nav aria-label={t("nav.main")} className="mt-8 flex flex-col divide-y border-y">{LINKS.map(([h, k]) => <a key={h} href={h} onClick={() => setOpen(false)} className="py-4 font-serif text-2xl">{t(k)}</a>)}</nav>
            <div className="mt-6 flex items-center gap-2"><LanguageMenu /><ThemeMenu /></div>
            <Button asChild size="lg" className="mt-6"><Link href="/workspace">{t("nav.open")}</Link></Button>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
