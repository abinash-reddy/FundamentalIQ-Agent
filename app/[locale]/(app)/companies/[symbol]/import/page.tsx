import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ImportPage } from "@/components/pages/import";
import { pageMeta } from "@/lib/page-meta";

type Props = { params: Promise<{ locale: string; symbol: string }> };
const valid = (v: string) => /^[A-Z0-9&-]{1,24}$/.test(v);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const v = decodeURIComponent(p.symbol);
  const meta = await pageMeta(p.locale, "nav.import", `/companies/${p.symbol}/import`);
  return { ...meta, title: valid(v) ? `${v}: ${meta.title}` : meta.title };
}
export default async function Page({ params }: Props) {
  const v = decodeURIComponent((await params).symbol);
  if (!valid(v)) notFound();
  return <ImportPage symbol={v} />;
}
