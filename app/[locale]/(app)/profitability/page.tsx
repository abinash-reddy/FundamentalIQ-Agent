import type { Metadata } from "next";
import { FocusPage } from "@/components/pages/focus";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMeta((await params).locale, "section.profitability", "/profitability", "page.profitability");
}
export default function Page() { return <FocusPage section="profitability" />; }
