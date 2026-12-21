import { z } from "zod";
import { analyseReport } from "../../../lib/analyse";
import { asAnalysisSnapshot, getReport, saveAnalysisState } from "../../../lib/reports";
import { rateLimit } from "../../../lib/rateLimit";

const RequestSchema = z.object({
  reportId: z.string().min(1),
  monthlySurplus: z.number().positive().optional(),
  findingResponses: z.record(z.string(), z.enum(["recognised", "not_recognised", "unsure"])).optional(),
});

export async function POST(request: Request) {
  const limited = rateLimit(request, "analyse", 30);
  if (limited) return limited;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: { code: "INVALID_JSON", message: "Send a JSON request body." } }, { status: 400 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: { code: "INVALID_REQUEST", message: "A valid reportId is required." } }, { status: 400 });
  }
  const report = await getReport(parsed.data.reportId);
  if (!report) {
    return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this report." } }, { status: 404 });
  }
  const analysis = analyseReport(report, parsed.data.monthlySurplus, parsed.data.findingResponses);
  if (report.source === "pdf") await saveAnalysisState(report._id, asAnalysisSnapshot(analysis));
  return Response.json(analysis);
}
