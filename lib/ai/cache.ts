import { createHash } from "node:crypto";
import { getDb } from "../db";

type CacheDocument = { hash: string; mode: string; output: unknown; expiresAt: Date; createdAt: Date; reportIds?: string[] };
const memoryCache = new Map<string, { output: unknown; expiresAt: number }>();
let ttlIndexPromise: Promise<string> | undefined;

export function makeCacheHash(input: {
  mode: string;
  findings: unknown;
  finance: unknown;
  surplus?: number;
  promptVersion: string;
}): string {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}

function cacheKey(hash: string, mode: string): string {
  return `${mode}:${hash}`;
}

function ttlDate(): Date {
  const days = Number(process.env.LLM_CACHE_TTL_DAYS ?? 30);
  return new Date(Date.now() + Math.max(1, Number.isFinite(days) ? days : 30) * 24 * 60 * 60 * 1000);
}

async function cacheCollection() {
  return (await getDb()).collection<CacheDocument>("llm_cache");
}

export async function readCache(hash: string, mode: string, reportId?: string): Promise<unknown | null> {
  const key = cacheKey(hash, mode);
  const memory = memoryCache.get(key);
  if (memory && memory.expiresAt > Date.now()) return memory.output;
  if (memory) memoryCache.delete(key);
  try {
    const cached = await (await cacheCollection()).findOne({ hash, mode, expiresAt: { $gt: new Date() } });
    if (!cached) return null;
    if (reportId) void (await cacheCollection()).updateOne({ hash, mode }, { $addToSet: { reportIds: reportId } });
    memoryCache.set(key, { output: cached.output, expiresAt: cached.expiresAt.getTime() });
    return cached.output;
  } catch {
    return null;
  }
}

export function writeCache(hash: string, mode: string, output: unknown, reportId?: string): void {
  memoryCache.set(cacheKey(hash, mode), { output, expiresAt: ttlDate().getTime() });
  void (async () => {
    try {
    const expiresAt = ttlDate();
    const collection = await cacheCollection();
    ttlIndexPromise ??= collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await ttlIndexPromise;
    await collection.updateOne(
      { hash, mode },
      { $set: { output, expiresAt, createdAt: new Date() }, ...(reportId ? { $addToSet: { reportIds: reportId } } : {}) },
      { upsert: true },
    );
    } catch {
      // The in-memory copy still serves this session if MongoDB is unavailable.
    }
  })();
}
