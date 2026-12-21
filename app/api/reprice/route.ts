import { z } from "zod";
import { analyseReport } from "../../../lib/analyse";
import { repriceLetter } from "../../../lib/ai/drafts";
import { getReport } from "../../../lib/reports";
import { rateLimit } from "../../../lib/rateLimit";

const RequestSchema = z.object({ reportId: z.string().min(1) });

export async function POST(request: Request) {
  const limited = rateLimit(request, "reprice", 10);
  if (limited) return limited;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: { code: "INVALID_JSON", message: "Send a JSON request body." } }, { status: 400 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: "A valid reportId is required." } }, { status: 400 });
  const report = await getReport(parsed.data.reportId);
  if (!report) return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this report." } }, { status: 404 });
  if (!analyseReport(report).finance.reprice) {
    return Response.json({ error: { code: "REPRICE_NOT_AVAILABLE", message: "There is no rate review opportunity in this report." } }, { status: 409 });
  }
  const draft = await repriceLetter(report);
  if (!draft) return Response.json({ error: { code: "REPRICE_NOT_AVAILABLE", message: "There is no rate review opportunity in this report." } }, { status: 409 });
  return Response.json(draft);
}
