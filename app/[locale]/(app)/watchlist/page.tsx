import type { Metadata } from "next";
import { WatchlistPage } from "@/components/pages/watchlist";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMeta((await params).locale, "nav.watchlist", "/watchlist", "page.watchlist");
}
export default function Page() { return <WatchlistPage />; }
