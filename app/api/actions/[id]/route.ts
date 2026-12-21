import { z } from "zod";
import { getReportState, saveAnalysisState } from "../../../../lib/reports";
import { rateLimit } from "../../../../lib/rateLimit";

const RequestSchema = z.object({ reportId: z.string().min(1), status: z.enum(["todo", "done", "dismissed"]) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(request, "actions", 60);
  if (limited) return limited;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: { code: "INVALID_JSON", message: "Send a JSON request body." } }, { status: 400 }); }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: "Choose a valid action status." } }, { status: 400 });
  const { id } = await context.params;
  const state = await getReportState(parsed.data.reportId);
  if (!state || state.report.source !== "pdf" || !state.analysis) return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this uploaded report." } }, { status: 404 });
  if (!state.analysis.actions.some((action) => action.id === id)) return Response.json({ error: { code: "ACTION_NOT_FOUND", message: "We could not find this action." } }, { status: 404 });
  const actions = state.analysis.actions.map((action) => action.id === id ? { ...action, status: parsed.data.status, updatedAt: new Date().toISOString() } : action);
  await saveAnalysisState(state.report._id, { ...state.analysis, actions });
  return Response.json({ actionId: id, status: parsed.data.status });
}
