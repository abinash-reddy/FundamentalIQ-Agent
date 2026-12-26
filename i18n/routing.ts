import { defineRouting } from "next-intl/routing";
import { LOCALES } from "@/lib/ai/schema";

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});
