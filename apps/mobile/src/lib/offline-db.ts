import * as SQLite from "expo-sqlite";
import { apiRequest } from "@/lib/api";

export type QueuedAction = {
  id: number;
  endpoint: string;
  method: string;
  payload: string;
  createdAt: string;
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync("encare_offline.db");
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS cached_run_sheet (
          date TEXT PRIMARY KEY NOT NULL,
          payload TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sync_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          endpoint TEXT NOT NULL,
          method TEXT NOT NULL,
          payload TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

export async function saveCachedRunSheet(date: string, data: unknown): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO cached_run_sheet (date, payload, updated_at) VALUES (?, ?, ?)`,
    date,
    JSON.stringify(data),
    new Date().toISOString()
  );
}

export async function getCachedRunSheet<T>(date: string): Promise<T | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ payload: string }>(
    `SELECT payload FROM cached_run_sheet WHERE date = ?`,
    date
  );
  if (!row) return null;
  try {
    return JSON.parse(row.payload) as T;
  } catch {
    return null;
  }
}

export async function enqueueOfflineAction(
  endpoint: string,
  method: "POST" | "PATCH" | "PUT",
  payload: Record<string, unknown>
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO sync_queue (endpoint, method, payload, created_at) VALUES (?, ?, ?, ?)`,
    endpoint,
    method,
    JSON.stringify(payload),
    new Date().toISOString()
  );
}

export async function getPendingSyncCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM sync_queue`
  );
  return row?.count ?? 0;
}

export async function flushSyncQueue(): Promise<{ synced: number; remaining: number }> {
  const db = await getDb();
  const items = await db.getAllAsync<QueuedAction>(
    `SELECT id, endpoint, method, payload, created_at as createdAt FROM sync_queue ORDER BY id ASC`
  );

  let synced = 0;
  for (const item of items) {
    try {
      await apiRequest(item.endpoint, {
        method: item.method,
        body: item.payload,
      });
      await db.runAsync(`DELETE FROM sync_queue WHERE id = ?`, item.id);
      synced += 1;
    } catch {
      // Stop on first network failure to preserve chronological ordering
      break;
    }
  }

  const remaining = await getPendingSyncCount();
  return { synced, remaining };
}
