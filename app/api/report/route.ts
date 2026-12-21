import { z } from "zod";
import { getDb } from "../../../lib/db";
import { recoverAccountsWithAI } from "../../../lib/parse/aiFallback";
import { mapReportText } from "../../../lib/parse/mapper";
import { extractPdfText, MAX_PDF_BYTES, PdfInputError } from "../../../lib/parse/pdf";
import { getReport } from "../../../lib/reports";
import { ReportSchema, type Report } from "../../../lib/schema";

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
    report = ReportSchema.parse({ ...report, parseWarnings });
    await (await getDb()).collection<Report>("reports").insertOne(report);
    return Response.json({ reportId: report._id, report, parseWarnings }, { status: 201 });
  } catch (error) {
    if (error instanceof PdfInputError) {
      const status = error.code === "TOO_MANY_PAGES" ? 413 : 422;
      return Response.json({ error: { code: error.code, message: error.message } }, { status });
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
  const report = await getReport(wrapper.data.reportId);
  if (!report || report.source !== "pdf") return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this uploaded report." } }, { status: 404 });
  const updated = ReportSchema.parse({ ...report, profile: { ...report.profile, ...wrapper.data.profile } });
  await (await getDb()).collection<Report>("reports").updateOne({ _id: updated._id }, { $set: { profile: updated.profile } });
  return Response.json({ reportId: updated._id, report: updated, parseWarnings: updated.parseWarnings ?? [] });
}
