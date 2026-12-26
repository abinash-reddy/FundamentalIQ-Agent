import type { Metadata } from "next";
import { WorkspacePage } from "@/components/pages/workspace";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMeta((await params).locale, "nav.workspace", "/workspace", "page.workspace");
}
export default function Page() { return <WorkspacePage />; }
