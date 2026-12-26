import type { Metadata } from "next";
import { MethodologyPage } from "@/components/pages/methodology";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMeta((await params).locale, "nav.methodology", "/methodology", "page.methodology");
}
export default function Page() { return <MethodologyPage />; }
