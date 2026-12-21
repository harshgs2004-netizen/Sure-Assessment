import { analyseReport } from "../lib/analyse";
import { getDb, getMongoClient } from "../lib/db";
import { makeCacheHash } from "../lib/ai/cache";
import { generatePlanWithFallback } from "../lib/ai/plan";
import { PROMPT_VERSION } from "../lib/ai/prompts";
import { loadPersonas } from "../lib/personas";

async function seed() {
  try {
    const days = Math.max(1, Number(process.env.LLM_CACHE_TTL_DAYS ?? 30));
    const collection = (await getDb()).collection("llm_cache");
    await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

    for (const report of Object.values(loadPersonas())) {
      const surplus = report.profile.monthlySurplus;
      const analysis = analyseReport(report, surplus);
      const hash = makeCacheHash({
        mode: "plan",
        findings: analysis.findings,
        finance: analysis.finance,
        surplus,
        promptVersion: PROMPT_VERSION,
      });
      const cached = await collection.findOne({ hash, mode: "plan", expiresAt: { $gt: new Date() } });
      if (cached) {
        process.stdout.write(`Seeded ${report._id} plan (cached).\n`);
        continue;
      }
      const output = await generatePlanWithFallback(analysis.actions, report, surplus);
      const now = new Date();
      await collection.updateOne(
        { hash, mode: "plan" },
        { $set: { output, expiresAt: new Date(now.getTime() + days * 86400000), createdAt: now } },
        { upsert: true },
      );
      process.stdout.write(`Seeded ${report._id} plan (${output.source}).\n`);
    }
    process.stdout.write("Persona plan cache is ready.\n");
  } finally {
    const client = await getMongoClient().catch(() => undefined);
    await client?.close();
  }
}

seed().catch((error: unknown) => {
  let detail = error instanceof Error ? error.message : "unknown error";
  for (const secret of [process.env.MONGODB_URI, process.env.MONGODB_USERNAME, process.env.MONGODB_PASSWORD, process.env.GEMINI_API_KEY]) {
    if (secret) detail = detail.split(secret).join("[redacted]");
  }
  process.stderr.write(`Seed failed: ${detail}\n`);
  process.exitCode = 1;
});
