import type { Metadata } from "next";
import { ComparePage } from "@/components/pages/compare";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMeta((await params).locale, "nav.compare", "/compare", "page.compare");
}
export default function Page() { return <ComparePage />; }
