import type { Metadata } from "next";
import { CompaniesPage } from "@/components/pages/companies";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMeta((await params).locale, "nav.companies", "/companies", "page.companies");
}
export default function Page() { return <CompaniesPage />; }
