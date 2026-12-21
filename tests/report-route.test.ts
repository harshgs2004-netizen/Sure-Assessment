import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as reportPost } from "../app/api/report/route";
import { REPORT_MAPPER_VERSION } from "../lib/parse/mapper";
import { makePdf } from "./helpers/pdf";

const { getDbMock, replaceOneMock, findOneMock, updateOneMock, createIndexMock } = vi.hoisted(() => ({
  getDbMock: vi.fn(),
  replaceOneMock: vi.fn(),
  findOneMock: vi.fn(),
  updateOneMock: vi.fn(),
  createIndexMock: vi.fn(),
}));
vi.mock("../lib/db", () => ({ getDb: getDbMock }));

beforeEach(() => {
  process.env.APP_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  getDbMock.mockReset();
  replaceOneMock.mockReset();
  findOneMock.mockReset();
  updateOneMock.mockReset();
  createIndexMock.mockReset().mockResolvedValue("idx");
  findOneMock.mockResolvedValue(undefined);
  getDbMock.mockResolvedValue({ collection: () => ({ replaceOne: replaceOneMock, findOne: findOneMock, updateOne: updateOneMock, createIndex: createIndexMock }) });
});

const reportText = [
  "TRANSUNION CIBIL CREDIT REPORT", "Name: Sample Borrower", "Report Date: 15/05/2026", "CIBIL Score: 720",
  "Account Type: Credit Card", "Member Name: Sample Bank", "Account Number: 123456789012", "Date Opened: 10/01/2020",
  "Current Balance: INR 18,000", "Credit Limit: INR 100,000", "Amount Overdue: INR 0", "Account Status: Active",
  "Enquiry Date: 10/04/2026", "Lender: Example Bank", "Purpose: Credit card application",
].join("\n");

function uploadRequest(bytes: Uint8Array, name = "sample.pdf", type = "application/pdf") {
  const form = new FormData();
  form.set("file", new File([Uint8Array.from(bytes).buffer], name, { type }));
  return new Request("http://local/api/report", { method: "POST", body: form });
}

describe("POST /api/report", () => {
  it("parses, validates, and stores a PDF report without storing the source file", async () => {
    const testPdf = makePdf([reportText]);
    const response = await reportPost(uploadRequest(testPdf));
    const result = await response.json();
    expect(response.status).toBe(201);
    expect(result.reportId).toBeTruthy();
    expect(result.report.accounts).toHaveLength(1);
    expect(replaceOneMock).toHaveBeenCalledOnce();
    expect(replaceOneMock.mock.calls[0][1]).toHaveProperty("encrypted");
    expect(replaceOneMock.mock.calls[0][1]).not.toHaveProperty("file");
    expect(replaceOneMock.mock.calls[0][1]).not.toHaveProperty("pdfBytes");
  });

  it("rejects wrong file types, files over the size limit, and overlong reports", async () => {
    const wrong = await reportPost(uploadRequest(makePdf([reportText]), "notes.txt", "text/plain"));
    expect(wrong.status).toBe(415);

    const tooLarge = uploadRequest(new Uint8Array(10 * 1024 * 1024 + 1));
    expect((await reportPost(tooLarge)).status).toBe(413);

    const tooManyPages = await reportPost(uploadRequest(makePdf(Array.from({ length: 31 }, () => "page"))));
    expect(tooManyPages.status).toBe(413);
  });

  it("rejects truncated PDFs with a clear parse error", async () => {
    const response = await reportPost(uploadRequest(new Uint8Array(Buffer.from("%PDF-1.4\n1 0 obj << >>\nendobj"))));
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("INVALID_PDF");
  });

  it("saves optional income, EMI, surplus, and home loan inputs", async () => {
    const report = {
      _id: "report-sample", userId: "anonymous", source: "pdf", bureau: "CIBIL", reportDate: "2026-05-15", score: 720,
      profile: { name: "Sample Borrower" }, accounts: [], enquiries: [], createdAt: new Date().toISOString(), parseWarnings: [],
    };
    findOneMock.mockResolvedValue(report);
    const response = await reportPost(new Request("http://local/api/report", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: report._id, profile: { monthlyNetIncome: 80000, additionalMonthlyEmis: 10000, monthlySurplus: 6000, homeLoan: { kind: "planned", amount: 5000000, tenureMonths: 240 } } }),
    }));
    expect(response.status).toBe(200);
    const saved = replaceOneMock.mock.calls[0][1];
    expect(saved.encrypted).toBeTruthy();
  });

  it("reprocesses a duplicate saved with an older mapper and keeps its report id", async () => {
    const oldReport = {
      _id: "report-legacy", userId: "anonymous", source: "pdf", bureau: "CIBIL", reportDate: "2026-05-15", score: null,
      profile: { name: "[Name not identified]", monthlySurplus: 5000 }, accounts: [], enquiries: [], createdAt: new Date().toISOString(),
    };
    findOneMock.mockImplementation(async (query: { contentHash?: string }) => query.contentHash ? { _id: oldReport._id } : oldReport);
    const visualText = [
      "CIBIL Score Report", "724", "Your CIBIL Score is 724 as of Date: 15/05/2026", "PERSONAL DETAILS", "Name", "Sample Person",
      "ALL ACCOUNTS", "OPEN ACCOUNTS", "Member Name", "Sample Bank", "Account Type", "Credit Card", "Account Number", "123456789012",
      "Credit Limit", "₹ 100,000", "Current Balance", "₹ 18,000", "Amount Overdue", "₹ 0", "Date Opened / Disbursed", "10/01/2020",
    ].join("\n");
    const response = await reportPost(uploadRequest(makePdf([visualText])));
    const result = await response.json();
    expect(response.status).toBe(201);
    expect(result.reportId).toBe(oldReport._id);
    expect(result.report.score).not.toBeNull();
    expect(result.report.accounts).toHaveLength(1);
    expect(result.report.profile.monthlySurplus).toBe(5000);
    expect(replaceOneMock.mock.calls[0][1].parserVersion).toBe(REPORT_MAPPER_VERSION);
  });
});
