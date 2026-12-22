import { getDb } from "../../../../lib/db";
import { getReportState } from "../../../../lib/reports";
import { rateLimit } from "../../../../lib/rateLimit";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(_request, "delete-report", 10);
  if (limited) return limited;
  const { id } = await context.params;
  const state = await getReportState(id);
  if (!state || state.report.source !== "pdf") return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this uploaded report." } }, { status: 404 });
  const db = await getDb();
  const cache = db.collection<{ hash: string; mode: string; reportIds?: string[] }>("llm_cache");
  const linkedCache = await cache.find({ reportIds: id }, { projection: { hash: 1, mode: 1 } }).toArray();
  await Promise.all([
    db.collection<{ _id: string }>("reports").deleteOne({ _id: id }),
    db.collection("findings").deleteMany({ reportId: id }),
    db.collection("actions").deleteMany({ reportId: id }),
    db.collection("disputes").deleteMany({ reportId: id }),
    db.collection("chat_messages").deleteMany({ reportId: id }),
    cache.updateMany({ reportIds: id }, { $pull: { reportIds: { $eq: id } } }),
  ]);
  for (const entry of linkedCache) await cache.deleteOne({ hash: entry.hash, mode: entry.mode, reportIds: { $size: 0 } });
  return Response.json({ deleted: true, reportId: id });
}
