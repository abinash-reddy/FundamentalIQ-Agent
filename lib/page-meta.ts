import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/** Localised title plus language alternates for one route. */
export async function pageMeta(locale: string, titleKey: string, path: string, descriptionKey?: string): Promise<Metadata> {
  const t = await getTranslations({ locale });
  return {
    title: t(titleKey), ...(descriptionKey ? { description: t(descriptionKey) } : {}),
    alternates: { canonical: locale === "en" ? path : `/${locale}${path}`, languages: { en: path, hi: `/hi${path}`, te: `/te${path}`, "x-default": path } },
  };
}
