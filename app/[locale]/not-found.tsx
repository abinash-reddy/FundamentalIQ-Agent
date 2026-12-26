import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations();
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-5 px-5">
      <Logo /><h1 className="font-serif text-4xl">{t("notFound.title")}</h1><p className="text-muted-foreground">{t("notFound.body")}</p>
      <Button asChild size="lg"><Link href="/workspace">{t("nav.open")}</Link></Button>
    </main>
  );
}
