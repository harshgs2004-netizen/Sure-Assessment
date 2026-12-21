import { z } from "zod";
import { analyseReport } from "../../../lib/analyse";
import { readCache, makeCacheHash, writeCache } from "../../../lib/ai/cache";
import { generatePlanWithFallback } from "../../../lib/ai/plan";
import { PROMPT_VERSION } from "../../../lib/ai/prompts";
import { getReport } from "../../../lib/reports";
import { templatePlan } from "../../../lib/actions/template";
import { rateLimit } from "../../../lib/rateLimit";

const RequestSchema = z.object({ reportId: z.string().min(1), monthlySurplus: z.number().positive().optional() });

function eventStream(initial: unknown, final: Promise<unknown>): Response {
  const encoder = new TextEncoder();
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(initial)}\n\n`));
      void final.then(
        (payload) => { if (!cancelled) controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)); },
        () => undefined,
      ).finally(() => {
        if (!cancelled) {
          cancelled = true;
          controller.close();
        }
      });
    },
    cancel() { cancelled = true; },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "plan", 20);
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

  const monthlySurplus = parsed.data.monthlySurplus ?? report.profile.monthlySurplus;
  const analysis = analyseReport(report, monthlySurplus);
  const hash = makeCacheHash({
    mode: "plan",
    findings: analysis.findings,
    finance: analysis.finance,
    surplus: monthlySurplus,
    promptVersion: PROMPT_VERSION,
  });
  const fallback = { ...templatePlan(analysis.actions, report), source: "template", attempts: 0 };
  const finalPlan = (async () => {
    const cached = await readCache(hash, "plan", report.source === "pdf" ? report._id : undefined);
    if (cached) return cached;
    const plan = await generatePlanWithFallback(analysis.actions, report, monthlySurplus);
    writeCache(hash, "plan", plan, report.source === "pdf" ? report._id : undefined);
    return plan;
  })();
  return eventStream(fallback, finalPlan);
}
