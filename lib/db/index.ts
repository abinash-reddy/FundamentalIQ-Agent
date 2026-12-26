"use client";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { z } from "zod";
import { SavedReportSchema, type SavedReport } from "@/lib/ai/schema";
import { DatasetSchema, type Dataset } from "@/lib/finance/types";

export const DB_NAME = "fundamentaliq";
export const DB_VERSION = 2;
const WatchSchema = z.object({ symbol: z.string().max(24), addedAt: z.string() });
const RecentSchema = z.object({ symbol: z.string().max(24), at: z.string() });
export type WatchItem = z.infer<typeof WatchSchema>;
export type RecentItem = z.infer<typeof RecentSchema>;
const SCHEMAS = { datasets: DatasetSchema, reports: SavedReportSchema, watchlist: WatchSchema, recent: RecentSchema };
export type StoreName = keyof typeof SCHEMAS;
export const STORES = Object.keys(SCHEMAS) as StoreName[];
type Rows = { datasets: Dataset; reports: SavedReport; watchlist: WatchItem; recent: RecentItem };

interface Schema extends DBSchema {
  datasets: { key: string; value: Dataset };
  reports: { key: string; value: SavedReport; indexes: { createdAt: string } };
  watchlist: { key: string; value: WatchItem };
  recent: { key: string; value: RecentItem };
}

export type StorageErrorCode = "storage_blocked" | "storage_full" | "storage_version" | "storage_unavailable" | "backup_invalid" | "backup_newer";
export class StorageError extends Error {
  constructor(readonly code: StorageErrorCode) { super(code); }
}
function wrap(e: unknown): StorageError {
  if (e instanceof StorageError) return e;
  const n = e instanceof Error ? e.name : "";
  return new StorageError(n === "QuotaExceededError" ? "storage_full" : n === "VersionError" ? "storage_version" : "storage_unavailable");
}

let handle: Promise<IDBPDatabase<Schema>> | null = null;
export function openStore(): Promise<IDBPDatabase<Schema>> {
  if (typeof indexedDB === "undefined") return Promise.reject(new StorageError("storage_unavailable"));
  handle ??= new Promise<IDBPDatabase<Schema>>((resolve, reject) => {
    openDB<Schema>(DB_NAME, DB_VERSION, {
      upgrade(db, from) {
        if (from < 1) {
          db.createObjectStore("datasets", { keyPath: "symbol" });
          db.createObjectStore("reports", { keyPath: "id" }).createIndex("createdAt", "createdAt");
          db.createObjectStore("watchlist", { keyPath: "symbol" });
        }
        if (from < 2) db.createObjectStore("recent", { keyPath: "symbol" });
      },
      blocked: () => reject(new StorageError("storage_blocked")),
      blocking: () => { void handle?.then((d) => d.close()); handle = null; },
      terminated: () => { handle = null; },
    }).then(resolve, (e) => reject(wrap(e)));
  });
  handle.catch(() => { handle = null; });
  return handle;
}
export async function closeStore() { const h = handle; handle = null; if (h) (await h).close(); }

const listeners = new Set<(s: StoreName) => void>();
export const onChange = (fn: (s: StoreName) => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const channel = typeof BroadcastChannel !== "undefined" && typeof window !== "undefined" ? new BroadcastChannel(DB_NAME) : null;
if (channel) channel.onmessage = (e: MessageEvent<StoreName>) => listeners.forEach((l) => l(e.data));
const notify = (s: StoreName) => { listeners.forEach((l) => l(s)); channel?.postMessage(s); };

/** Rows that no longer match the schema are skipped, so one damaged record cannot break the app. */
export async function getAll<S extends StoreName>(store: S): Promise<Rows[S][]> {
  try {
    const rows = await (await openStore()).getAll(store);
    return rows.flatMap((r) => { const p = SCHEMAS[store].safeParse(r); return p.success ? [p.data as Rows[S]] : []; });
  } catch (e) { throw wrap(e); }
}
export async function getOne<S extends StoreName>(store: S, key: string): Promise<Rows[S] | null> {
  try {
    const p = SCHEMAS[store].safeParse(await (await openStore()).get(store, key));
    return p.success ? (p.data as Rows[S]) : null;
  } catch (e) { throw wrap(e); }
}
export async function put<S extends StoreName>(store: S, value: Rows[S]): Promise<void> {
  const v = SCHEMAS[store].parse(value) as Rows[S];
  try { await (await openStore()).put(store, v); } catch (e) { throw wrap(e); }
  notify(store);
}
export async function remove(store: StoreName, key: string): Promise<void> {
  try { await (await openStore()).delete(store, key); } catch (e) { throw wrap(e); }
  notify(store);
}
export async function clearAll(): Promise<void> {
  try {
    const tx = (await openStore()).transaction(STORES, "readwrite");
    await Promise.all([...STORES.map((s) => tx.objectStore(s).clear()), tx.done]);
  } catch (e) { throw wrap(e); }
  STORES.forEach(notify);
}

const BackupSchema = z.object({
  app: z.literal("fundamentaliq"), version: z.number().int(), exportedAt: z.string(),
  datasets: z.array(DatasetSchema), reports: z.array(SavedReportSchema), watchlist: z.array(WatchSchema), recent: z.array(RecentSchema),
});
export async function exportBackup(): Promise<string> {
  const [datasets, reports, watchlist, recent] = await Promise.all([getAll("datasets"), getAll("reports"), getAll("watchlist"), getAll("recent")]);
  return JSON.stringify({ app: "fundamentaliq", version: DB_VERSION, exportedAt: new Date().toISOString(), datasets, reports, watchlist, recent }, null, 2);
}
export async function importBackup(text: string): Promise<number> {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new StorageError("backup_invalid"); }
  if (raw && typeof raw === "object" && "version" in raw && Number(raw.version) > DB_VERSION) throw new StorageError("backup_newer");
  const p = BackupSchema.safeParse(raw);
  if (!p.success) throw new StorageError("backup_invalid");
  try {
    const tx = (await openStore()).transaction(STORES, "readwrite");
    await Promise.all([
      ...p.data.datasets.map((r) => tx.objectStore("datasets").put(r)), ...p.data.reports.map((r) => tx.objectStore("reports").put(r)),
      ...p.data.watchlist.map((r) => tx.objectStore("watchlist").put(r)), ...p.data.recent.map((r) => tx.objectStore("recent").put(r)), tx.done,
    ]);
  } catch (e) { throw wrap(e); }
  STORES.forEach(notify);
  return p.data.datasets.length + p.data.reports.length + p.data.watchlist.length;
}
