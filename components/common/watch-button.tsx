"use client";
import { cn } from "cn";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { put, remove, StorageError } from "@/lib/db";
import { useRows } from "@/lib/hooks/data";
import { useT } from "@/lib/hooks/i18n";

export function WatchButton({ symbol, name }: { symbol: string; name: string }) {
  const t = useT();
  const { rows, loading } = useRows("watchlist");
  const item = rows.find((r) => r.symbol === symbol);
  const toggle = async () => {
    try {
      if (item) {
        await remove("watchlist", symbol);
        toast(t("watch.removed", { name }), { action: { label: t("common.undo"), onClick: () => void put("watchlist", item) } });
      } else {
        await put("watchlist", { symbol, addedAt: new Date().toISOString() });
        toast(t("watch.added", { name }));
      }
    } catch (e) { toast.error(t(`storage.${e instanceof StorageError ? e.code : "storage_unavailable"}`)); }
  };
  return <Button variant="outline" onClick={toggle} disabled={loading} aria-pressed={Boolean(item)}><Star className={cn("transition-[fill]", item ? "fill-current text-brand-text" : "fill-transparent")} aria-hidden />{t(item ? "watch.saved" : "watch.add")}</Button>;
}
