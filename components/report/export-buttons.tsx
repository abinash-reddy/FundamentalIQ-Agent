"use client";
import { Check, Download, Printer } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { SavedReport } from "@/lib/ai/schema";
import { toCsv, toJson, toMarkdown, type ExportKind } from "@/lib/export";
import { useFormat, useT } from "@/lib/hooks/i18n";

export function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export function ExportButtons({ report }: { report: SavedReport }) {
  const t = useT();
  const f = useFormat();
  const [done, setDone] = useState<ExportKind | null>(null);
  const save = (k: ExportKind) => {
    const text = k === "md" ? toMarkdown(report, f, t) : k === "json" ? toJson(report, t) : toCsv(report, f, t);
    download(`${report.input.company.symbol.toLowerCase()}-report-${report.createdAt.slice(0, 10)}.${k}`, { md: "text/markdown;charset=utf-8", json: "application/json", csv: "text/csv;charset=utf-8" }[k], text);
    setDone(k);
    setTimeout(() => setDone(null), 1600);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild><Link href={`/reports/${report.id}/print`}><Printer aria-hidden />{t("export.pdf")}</Link></Button>
      {(["md", "json", "csv"] as const).map((k) => <Button key={k} variant="outline" onClick={() => save(k)}>{done === k ? <Check aria-hidden /> : <Download aria-hidden />}{t(`export.${k}`)}</Button>)}
      <span className="sr-only" role="status">{done ? t("export.done") : ""}</span>
    </div>
  );
}
