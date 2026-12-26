import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintPage } from "@/components/pages/print";
import { pageMeta } from "@/lib/page-meta";

type Props = { params: Promise<{ locale: string; id: string }> };
const valid = (v: string) => /^[a-z0-9-]{1,60}$/.test(v);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const v = decodeURIComponent(p.id);
  const meta = await pageMeta(p.locale, "report.title", `/reports/${p.id}/print`);
  return { ...meta, title: valid(v) ? `${meta.title}` : meta.title };
}
export default async function Page({ params }: Props) {
  const v = decodeURIComponent((await params).id);
  if (!valid(v)) notFound();
  return <PrintPage id={v} />;
}
