import { z } from "zod";
import { analyseReport } from "../../../../lib/analyse";
import { getDb } from "../../../../lib/db";
import { getReport } from "../../../../lib/reports";

const RequestSchema = z.object({
  reportId: z.string().min(1),
  userResponse: z.enum(["recognised", "not_recognised", "unsure"]),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: { code: "INVALID_JSON", message: "Send a JSON request body." } }, { status: 400 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: "Choose a valid response." } }, { status: 400 });
  const { id } = await context.params;
  const report = await getReport(parsed.data.reportId);
  if (!report) return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this report." } }, { status: 404 });
  const finding = analyseReport(report).findings.find((item) => item.id === id && item.confidence === "possible");
  if (!finding) return Response.json({ error: { code: "FINDING_NOT_FOUND", message: "We could not find this possible report issue." } }, { status: 404 });

  const db = await getDb();
  await db.collection("findings").updateOne(
    { reportId: report._id, findingId: finding.id },
    { $set: { reportId: report._id, findingId: finding.id, userResponse: parsed.data.userResponse, updatedAt: new Date() } },
    { upsert: true },
  );
  const actions = db.collection("actions");
  if (parsed.data.userResponse === "not_recognised") {
    const actionId = `DISPUTE-${finding.id}`;
    await actions.updateOne(
      { reportId: report._id, actionId },
      { $set: { reportId: report._id, actionId, type: "DISPUTE", findingId: finding.id, accountId: finding.accountId, status: "todo", updatedAt: new Date() } },
      { upsert: true },
    );
  } else {
    await actions.updateOne(
      { reportId: report._id, findingId: finding.id, type: "DISPUTE" },
      { $set: { status: "dismissed", updatedAt: new Date() } },
    );
  }
  return Response.json({ findingId: finding.id, userResponse: parsed.data.userResponse });
}
