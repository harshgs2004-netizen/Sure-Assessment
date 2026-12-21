import { z } from "zod";
import { analyseReport } from "../../../../lib/analyse";
import { getReportState, saveAnalysisState, asAnalysisSnapshot } from "../../../../lib/reports";
import { rateLimit } from "../../../../lib/rateLimit";

const RequestSchema = z.object({
  reportId: z.string().min(1),
  userResponse: z.enum(["recognised", "not_recognised", "unsure"]),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(request, "findings", 60);
  if (limited) return limited;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: { code: "INVALID_JSON", message: "Send a JSON request body." } }, { status: 400 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: "Choose a valid response." } }, { status: 400 });
  const { id } = await context.params;
  const state = await getReportState(parsed.data.reportId);
  if (!state) return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this report." } }, { status: 404 });
  const analysis = state.analysis ?? asAnalysisSnapshot(analyseReport(state.report));
  const finding = analysis.findings.find((item) => item.id === id && item.confidence === "possible");
  if (!finding) return Response.json({ error: { code: "FINDING_NOT_FOUND", message: "We could not find this possible report issue." } }, { status: 404 });
  const findings = analysis.findings.map((item) => item.id === id ? { ...item, userResponse: parsed.data.userResponse } : item);
  const actions = [...analysis.actions];
  const actionId = `DISPUTE-${finding.id}`;
  const existing = actions.findIndex((action) => action.id === actionId);
  if (parsed.data.userResponse === "not_recognised") {
    const action = { id: actionId, type: "DISPUTE" as const, accountId: finding.accountId, params: {}, scoreImpact: [0, 0] as [number, number], effort: 2 as const, urgency: 2 as const, priority: 2, status: "todo" as const, updatedAt: new Date().toISOString() };
    if (existing < 0) actions.push(action); else actions[existing] = { ...actions[existing], status: "todo", updatedAt: action.updatedAt };
  } else if (existing >= 0) actions[existing] = { ...actions[existing], status: "dismissed", updatedAt: new Date().toISOString() };
  if (state.report.source === "pdf") await saveAnalysisState(state.report._id, { ...analysis, findings, actions });
  return Response.json({ findingId: finding.id, userResponse: parsed.data.userResponse });
}
