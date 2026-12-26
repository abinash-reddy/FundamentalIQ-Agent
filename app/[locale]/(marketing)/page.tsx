import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { LandingNav } from "@/components/landing/nav";
import { LandingSections } from "@/components/landing/sections";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/ai/schema";
import { landingData } from "@/lib/landing-data";
import { pageMeta } from "@/lib/page-meta";

type Props = { params: Promise<{ locale: string }> };
const NEEDED = ["nav", "theme", "hero", "land", "statement", "search", "source", "common", "fact", "calc", "charts", "cash", "valuation", "risk", "report", "how", "faq", "section", "noData"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { alternates } = await pageMeta(locale, "brand.tagline", locale === "en" ? "/" : "");
  return { alternates: { ...alternates, languages: { en: "/", hi: "/hi", te: "/te", "x-default": "/" } } };
}

export default async function Home({ params }: Props) {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale });
  const messages = await getMessages({ locale });
  return (
    <NextIntlClientProvider messages={Object.fromEntries(Object.entries(messages).filter(([k]) => NEEDED.includes(k)))}>
      <LandingNav />
      <main id="main" tabIndex={-1} className="overflow-x-clip outline-none"><LandingSections d={landingData(locale, (k) => t(k))} /></main>
      <footer className="border-t py-12">
        <div className="mx-auto grid max-w-[84rem] gap-8 px-5 md:grid-cols-[1fr_1.6fr] md:px-10">
          <div className="space-y-3"><Logo /><p className="text-sm text-muted-foreground">{t("brand.tagline")}</p><nav aria-label={t("nav.footer")} className="flex flex-wrap gap-x-5 text-sm">{(["/workspace", "/companies", "/methodology", "/settings"] as const).map((h) => <Link key={h} href={h} className="inline-flex min-h-11 items-center hover:underline">{t(`nav.${h.slice(1)}`)}</Link>)}</nav></div>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("common.disclaimer")}</p>
        </div>
      </footer>
    </NextIntlClientProvider>
  );
}
