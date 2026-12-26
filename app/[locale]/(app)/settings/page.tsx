import type { Metadata } from "next";
import { SettingsPage } from "@/components/pages/settings";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMeta((await params).locale, "nav.settings", "/settings", "page.settings");
}
export default function Page() { return <SettingsPage />; }
