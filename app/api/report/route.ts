import { createHash } from "node:crypto";
import { z } from "zod";
import { getDb } from "../../../lib/db";
import { ensureDatabaseIndexes } from "../../../lib/dbIndexes";
import { recoverAccountsWithAI } from "../../../lib/parse/aiFallback";
import { mapReportText, REPORT_MAPPER_VERSION } from "../../../lib/parse/mapper";
import { extractPdfText, MAX_PDF_BYTES, PdfInputError } from "../../../lib/parse/pdf";
import { getReportState, saveReportState, type ReportState } from "../../../lib/reports";
import { ReportSchema } from "../../../lib/schema";
import { rateLimit } from "../../../lib/rateLimit";

export const runtime = "nodejs";

const HomeLoanInputSchema = z.object({
  kind: z.enum(["planned", "existing"]),
  amount: z.number().nonnegative(),
  tenureMonths: z.number().int().positive(),
  currentRatePct: z.number().nonnegative().optional(),
  lender: z.string().trim().min(1).max(120).optional(),
});
const ProfileInputSchema = z.object({
  monthlyNetIncome: z.number().nonnegative().optional(),
  additionalMonthlyEmis: z.number().nonnegative().optional(),
  monthlySurplus: z.number().nonnegative().optional(),
  homeLoan: HomeLoanInputSchema.optional(),
});

export async function POST(request: Request) {
  const limited = rateLimit(request, "report", 12);
  if (limited) return limited;
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_PDF_BYTES + 64 * 1024) {
    return Response.json({ error: { code: "FILE_TOO_LARGE", message: "This PDF is over 10 MB. Choose a smaller file." } }, { status: 413 });
  }

  if (request.headers.get("content-type")?.includes("application/json")) {
    return updateProfile(request);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: { code: "INVALID_UPLOAD", message: "Choose a PDF report and try again." } }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: { code: "FILE_REQUIRED", message: "Choose a credit report PDF to upload." } }, { status: 400 });
  if (file.size > MAX_PDF_BYTES) return Response.json({ error: { code: "FILE_TOO_LARGE", message: "This PDF is over 10 MB. Choose a smaller file." } }, { status: 413 });
  if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return Response.json({ error: { code: "INVALID_FILE_TYPE", message: "Only PDF files are supported." } }, { status: 415 });
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentHash = createHash("sha256").update(bytes).digest("hex");
    const db = await getDb();
    await ensureDatabaseIndexes(db);
    let existingState: ReportState | undefined;
    const duplicate = await db.collection("reports").findOne({ contentHash }, { projection: { _id: 1 } });
    if (duplicate && typeof duplicate._id === "string") {
      existingState = await getReportState(duplicate._id);
      if (existingState?.parserVersion === REPORT_MAPPER_VERSION) {
        return Response.json({ reportId: existingState.report._id, report: existingState.report, parseWarnings: existingState.report.parseWarnings ?? [], duplicate: true });
      }
    }
    const extracted = await extractPdfText(bytes);
    const mapped = mapReportText(extracted.text);
    let report = mapped.report;
    let parseWarnings = [...mapped.parseWarnings];
    if (report.accounts.length === 0) {
      const recovered = await recoverAccountsWithAI(extracted.text, report.profile.name, report.reportDate);
      if (recovered?.length) {
        report = { ...report, accounts: recovered };
        parseWarnings = parseWarnings.filter((warning) => !warning.startsWith("No account sections were identified."));
        parseWarnings.push("Account details were recovered from the masked report text with AI. Please review them.");
      }
    }
    if (existingState) {
      report = {
        ...report,
        _id: existingState.report._id,
        userId: existingState.report.userId,
        createdAt: existingState.report.createdAt,
        profile: {
          ...report.profile,
          monthlyNetIncome: existingState.report.profile.monthlyNetIncome,
          additionalMonthlyEmis: existingState.report.profile.additionalMonthlyEmis,
          monthlySurplus: existingState.report.profile.monthlySurplus,
          foirCapPct: existingState.report.profile.foirCapPct,
          homeLoan: existingState.report.profile.homeLoan,
        },
      };
    }
    report = ReportSchema.parse({ ...report, parseWarnings });
    await saveReportState({ report, contentHash, parserVersion: REPORT_MAPPER_VERSION });
    return Response.json({ reportId: report._id, report, parseWarnings }, { status: 201 });
  } catch (error) {
    if (error instanceof PdfInputError) {
      const status = error.code === "TOO_MANY_PAGES" ? 413 : 422;
      return Response.json({ error: { code: error.code, message: error.message } }, { status });
    }
    if (error instanceof Error && error.message.includes("APP_ENCRYPTION_KEY")) {
      return Response.json({ error: { code: "SECURE_STORAGE_UNAVAILABLE", message: "Secure report storage is not configured. Use a sample profile or contact the app administrator." } }, { status: 503 });
    }
    if (error instanceof Error && /Mongo|server selection|connection|index/i.test(`${error.name} ${error.message}`)) {
      return Response.json({ error: { code: "STORAGE_UNAVAILABLE", message: "We could not securely save this report. Please try again later." } }, { status: 503 });
    }
    return Response.json({ error: { code: "REPORT_PROCESSING_FAILED", message: "We could not finish reading this report. Try again or use a sample profile." } }, { status: 422 });
  }
}

async function updateProfile(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: { code: "INVALID_JSON", message: "Send a JSON request body." } }, { status: 400 });
  }
  const wrapper = z.object({ reportId: z.string().min(1), profile: ProfileInputSchema }).safeParse(body);
  if (!wrapper.success) return Response.json({ error: { code: "INVALID_PROFILE", message: "Check the optional income, EMI, and home loan details." } }, { status: 400 });
  const state = await getReportState(wrapper.data.reportId);
  if (!state || state.report.source !== "pdf") return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this uploaded report." } }, { status: 404 });
  const updated = ReportSchema.parse({ ...state.report, profile: { ...state.report.profile, ...wrapper.data.profile } });
  await saveReportState({ ...state, report: updated });
  return Response.json({ reportId: updated._id, report: updated, parseWarnings: updated.parseWarnings ?? [] });
}
