import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { AppShell } from "@/components/common/app-shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <NextIntlClientProvider><AppShell>{children}</AppShell></NextIntlClientProvider>;
}
