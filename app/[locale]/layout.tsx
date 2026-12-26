import type { Metadata, Viewport } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Providers } from "@/components/common/providers";
import { fontClass } from "@/app/fonts";
import { routing } from "@/i18n/routing";
import "../globals.css";

const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale });
  return {
    metadataBase: new URL(origin),
    title: { default: `FundamentalIQ AI – ${t("brand.tagline")}`, template: "%s – FundamentalIQ AI" },
    description: t("hero.description"),
    openGraph: { title: "FundamentalIQ AI", description: t("brand.tagline"), type: "website", locale },
    alternates: { languages: { en: "/", hi: "/hi", te: "/te", "x-default": "/" } },
  };
}
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F6F7F3" }, { media: "(prefers-color-scheme: dark)", color: "#0B1114" }] };

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={locale} className={fontClass(locale)} suppressHydrationWarning>
      <body>
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
