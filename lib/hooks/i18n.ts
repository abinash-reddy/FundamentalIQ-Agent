"use client";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import type { Locale } from "@/lib/ai/schema";
import type { T } from "@/lib/export";
import { createFormatter, type DisplayUnit } from "@/lib/format";
import { usePrefs } from "./prefs";

export function useT(): T {
  const t = useTranslations();
  return useMemo(() => (key, values) => t(key, values), [t]);
}
export function useFormat(unit?: DisplayUnit) {
  const t = useT();
  const locale = useLocale() as Locale;
  const pref = usePrefs((s) => s.unit);
  return useMemo(() => createFormatter(locale, unit ?? pref, (k) => t(k)), [locale, unit, pref, t]);
}
