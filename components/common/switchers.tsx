"use client";
import { Languages, MoonStar, Sun, SunMoon } from "lucide-react";
import { useLocale } from "next-intl";
import { useTheme } from "next-themes";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { LOCALES, type Locale } from "@/lib/ai/schema";
import { useT } from "@/lib/hooks/i18n";
import { useMounted } from "@/lib/motion/use-reveal";

export const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", hi: "हिन्दी", te: "తెలుగు" };

export function useLocaleSwitch() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const change = (locale: Locale) => start(() => router.replace(`${pathname}${window.location.search}${window.location.hash}`, { locale, scroll: false }));
  return { change, pending };
}
export function LanguageMenu() {
  const t = useT();
  const locale = useLocale();
  const { change, pending } = useLocaleSwitch();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild><Button variant="ghost" aria-label={`${t("nav.language")}: ${LANGUAGE_NAMES[locale as Locale]} (${locale})`} disabled={pending} className="px-2.5"><Languages aria-hidden /><span className="uppercase" aria-hidden>{locale}</span></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup value={locale} onValueChange={(v) => change(v as Locale)}>
          {LOCALES.map((l) => <DropdownMenuRadioItem key={l} value={l} lang={l} className="min-h-11 md:min-h-9">{LANGUAGE_NAMES[l]}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
export function ThemeMenu() {
  const t = useT();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={t("nav.theme")}><Sun className="dark:hidden" aria-hidden /><MoonStar className="hidden dark:block" aria-hidden /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup value={mounted ? theme : undefined} onValueChange={setTheme}>
          {([["dark", MoonStar], ["light", Sun], ["system", SunMoon]] as const).map(([v, I]) => <DropdownMenuRadioItem key={v} value={v} className="min-h-11 md:min-h-9"><I className="size-4" aria-hidden />{t(`theme.${v}`)}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
