import { z } from "zod";
import { analyseReport } from "../../../lib/analyse";
import { disputeLetter } from "../../../lib/ai/drafts";
import { getReportState } from "../../../lib/reports";
import { rateLimit } from "../../../lib/rateLimit";

const RequestSchema = z.object({
  reportId: z.string().min(1),
  findingId: z.string().min(1),
  confirmed: z.literal(true),
  userEvidence: z.object({
    incorrect: z.string().trim().min(1).max(1000),
    correct: z.string().trim().min(1).max(1000),
    date: z.string().trim().max(100).optional(),
    notes: z.string().trim().max(1200).optional(),
  }),
});

export async function POST(request: Request) {
  const limited = rateLimit(request, "dispute", 10);
  if (limited) return limited;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: { code: "INVALID_JSON", message: "Send a JSON request body." } }, { status: 400 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: { code: "CONFIRMATION_REQUIRED", message: "Confirm the report issue and add what you believe is incorrect and correct." } }, { status: 400 });
  const state = await getReportState(parsed.data.reportId);
  if (!state) return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this report." } }, { status: 404 });
  const analysis = state.analysis ?? analyseReport(state.report);
  const finding = analysis.findings.find((item) => item.id === parsed.data.findingId && item.confidence === "possible");
  if (!finding) return Response.json({ error: { code: "FINDING_NOT_FOUND", message: "We could not find this possible report issue." } }, { status: 404 });

  if (finding.userResponse !== "not_recognised") return Response.json({ error: { code: "DISPUTE_PRECONDITION", message: "Choose “No, something is wrong” on this finding before drafting a dispute." } }, { status: 409 });

  const draft = await disputeLetter(state.report, finding, parsed.data.userEvidence);
  return Response.json(draft);
}
