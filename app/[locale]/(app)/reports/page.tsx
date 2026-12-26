import type { Metadata } from "next";
import { ReportsPage } from "@/components/pages/reports";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMeta((await params).locale, "nav.reports", "/reports", "page.reports");
}
export default function Page() { return <ReportsPage />; }
