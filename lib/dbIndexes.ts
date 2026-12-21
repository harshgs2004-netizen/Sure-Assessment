import type { Db } from "mongodb";

let indexesReady: Promise<void> | undefined;

export function ensureDatabaseIndexes(db: Db): Promise<void> {
  indexesReady ??= Promise.all([
    db.collection("users").createIndex({ id: 1 }, { unique: true }),
    db.collection("reports").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("reports").createIndex({ contentHash: 1 }, { unique: true, sparse: true }),
    db.collection("findings").createIndex({ reportId: 1 }),
    db.collection("actions").createIndex({ reportId: 1 }),
    db.collection("llm_cache").createIndex({ hash: 1, mode: 1 }, { unique: true }),
    db.collection("llm_cache").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("disputes").createIndex({ reportId: 1 }),
  ]).then(() => undefined).catch((error) => {
    indexesReady = undefined;
    throw error;
  });
  return indexesReady;
}
