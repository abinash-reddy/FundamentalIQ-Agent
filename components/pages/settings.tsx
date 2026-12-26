"use client";
import { Download, Trash2, Upload } from "lucide-react";
import { useLocale } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { LANGUAGE_NAMES, useLocaleSwitch } from "@/components/common/switchers";
import { PageHeader, Segmented } from "@/components/common/ui";
import { download } from "@/components/report/export-buttons";
import { useHealth } from "@/components/report/research-panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { LOCALES, type Locale } from "@/lib/ai/schema";
import { PROVIDERS } from "@/lib/data/providers";
import { clearAll, exportBackup, importBackup, StorageError } from "@/lib/db";
import { DISPLAY_UNITS } from "@/lib/format";
import { useT } from "@/lib/hooks/i18n";
import { usePrefs } from "@/lib/hooks/prefs";
import { useMounted } from "@/lib/motion/use-reveal";

const Item = ({ title, body, children }: { title: string; body?: string; children: ReactNode }) => <div className="flex flex-wrap items-center justify-between gap-4 py-5"><div className="max-w-xl"><h3 className="font-medium">{title}</h3>{body && <p className="text-sm text-muted-foreground">{body}</p>}</div><div className="flex flex-wrap gap-2">{children}</div></div>;
const Check = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => <label className="flex min-h-11 min-w-11 items-center justify-center"><input type="checkbox" aria-label={label} checked={on} onChange={(e) => set(e.target.checked)} className="size-5 accent-[var(--brand)]" /></label>;

export function SettingsPage() {
  const t = useT();
  const locale = useLocale() as Locale;
  const { change } = useLocaleSwitch();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const prefs = usePrefs();
  const health = useHealth();
  const file = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Record<string, boolean>>({});
  const [ask, setAsk] = useState(false);
  useEffect(() => { let on = true; void Promise.all(PROVIDERS.map(async (p) => [p.id, (await p.isAvailable()).ok] as const)).then((r) => { if (on) setStatus(Object.fromEntries(r)); }); return () => { on = false; }; }, []);
  const failed = (e: unknown) => toast.error(t(`storage.${e instanceof StorageError ? e.code : "storage_unavailable"}`));
  return (
    <div className="space-y-9">
      <PageHeader title={t("nav.settings")} intro={t("page.settings")} />
      <section><h2 className="text-lg font-semibold">{t("settings.display")}</h2><div className="divide-y border-y">
        <Item title={t("nav.language")}><Segmented label={t("nav.language")} value={locale} onChange={change} options={LOCALES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))} /></Item>
        <Item title={t("nav.theme")}><Segmented label={t("nav.theme")} value={mounted ? (theme ?? "dark") : "dark"} onChange={setTheme} options={["dark", "light", "system"].map((v) => ({ value: v, label: t(`theme.${v}`) }))} /></Item>
        <Item title={t("settings.motion")} body={t("settings.motionBody")}><Check label={t("settings.motion")} on={prefs.reduceMotion} set={(v) => prefs.set({ reduceMotion: v })} /></Item>
        <Item title={t("controls.unit")} body={t("settings.unitBody")}><Segmented label={t("controls.unit")} value={prefs.unit} onChange={(v) => prefs.set({ unit: v })} options={DISPLAY_UNITS.map((u) => ({ value: u, label: t(`unit.${u}`) }))} /></Item>
        <Item title={t("controls.leases")} body={t("settings.leasesBody")}><Check label={t("controls.leases")} on={prefs.includeLeases} set={(v) => prefs.set({ includeLeases: v })} /></Item></div></section>
      <section><h2 className="text-lg font-semibold">{t("settings.sources")}</h2><p className="text-sm text-muted-foreground">{t("method.sourcesBody")}</p>
        <ul className="mt-3 divide-y border-y">{PROVIDERS.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm"><span className="max-w-xl"><span className="font-medium">{t(`provider.${p.id}`)}</span><span className="block text-muted-foreground">{t(`provider.${p.id}_note`)}</span></span><span className={status[p.id] ? "text-positive" : "text-muted-foreground"}>{t(status[p.id] ? "settings.on" : "settings.off")}</span></li>)}</ul></section>
      <section><h2 className="text-lg font-semibold">{t("settings.ai")}</h2><div className="divide-y border-y"><Item title={t(health?.configured ? "settings.aiOn" : "ai.connectTitle")} body={health?.configured ? t("settings.aiModel", { model: health.model }) : t("ai.connectBody")}><span className={health?.configured ? "text-sm text-positive" : "text-sm text-muted-foreground"}>{t(health?.configured ? "settings.on" : "settings.off")}</span></Item><Item title={t("settings.consent")} body={t("ai.consent")}><Check label={t("settings.consent")} on={prefs.aiConsent} set={(v) => prefs.set({ aiConsent: v })} /></Item></div></section>
      <section><h2 className="text-lg font-semibold">{t("settings.data")}</h2><p className="text-sm text-muted-foreground">{t("storage.local")}</p><div className="divide-y border-y">
        <Item title={t("settings.backup")} body={t("settings.backupBody")}>
          <Button variant="outline" onClick={() => exportBackup().then((x) => download(`fundamentaliq-backup-${new Date().toISOString().slice(0, 10)}.json`, "application/json", x), failed)}><Download aria-hidden />{t("settings.export")}</Button>
          <Button variant="outline" onClick={() => file.current?.click()}><Upload aria-hidden />{t("settings.import")}</Button>
          <input ref={file} type="file" accept=".json" className="hidden" aria-label={t("settings.import")} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { toast.success(t("settings.imported", { count: await importBackup(await f.text()) })); } catch (x) { failed(x); } }} /></Item>
        <Item title={t("settings.delete")} body={t("settings.deleteBody")}>
          <Dialog open={ask} onOpenChange={setAsk}><DialogTrigger asChild><Button variant="destructive"><Trash2 aria-hidden />{t("settings.delete")}</Button></DialogTrigger>
            <DialogContent showCloseButton={false} className="p-6"><DialogTitle className="text-lg">{t("settings.deleteAsk")}</DialogTitle><DialogDescription>{t("settings.deleteBody")}</DialogDescription><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => setAsk(false)}>{t("common.cancel")}</Button><Button variant="destructive" onClick={() => clearAll().then(() => { setAsk(false); prefs.set({ lastCompany: null }); toast(t("settings.deleted")); }, failed)}>{t("settings.delete")}</Button></div></DialogContent></Dialog></Item></div></section>
    </div>
  );
}
