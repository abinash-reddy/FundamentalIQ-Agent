"use client";
import { Notice } from "@/components/common/ui";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/hooks/i18n";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useT();
  return <Notice tone="negative" title={t("error.title")} action={<Button variant="outline" onClick={reset}>{t("common.retry")}</Button>}>{t("error.body")}</Notice>;
}
