import { describe, expect, it } from "vitest";
import { mapReportText } from "../lib/parse/mapper";
import { extractPdfText, PdfInputError } from "../lib/parse/pdf";
import { recoverAccountsWithAI } from "../lib/parse/aiFallback";
import { makePdf } from "./helpers/pdf";

const sampleText = [
  "TRANSUNION CIBIL CREDIT REPORT",
  "Name: Sample Borrower",
  "Report Date: 15/05/2026",
  "CIBIL Score: 720",
  "Accounts",
  "Account Type: Credit Card",
  "Member Name: Sample Bank",
  "Account Number: 123456789012",
  "Date Opened: 10/01/2020",
  "Current Balance: INR 18,000",
  "Credit Limit: INR 100,000",
  "Amount Overdue: INR 0",
  "Account Status: Active",
  "Enquiry History",
  "Enquiry Date: 10/04/2026",
  "Lender: Example Bank",
  "Purpose: Credit card application",
].join("\n");

describe("PDF extraction", () => {
  it("extracts text from a PDF and enforces the page limit", async () => {
    const parsed = await extractPdfText(makePdf([sampleText]));
    expect(parsed.text).toContain("Sample Borrower");
    expect(parsed.pages).toBe(1);
    await expect(extractPdfText(makePdf(Array.from({ length: 31 }, () => "page")))).rejects.toMatchObject({ code: "TOO_MANY_PAGES" });
  });

  it("rejects wrong file data and truncated PDFs", async () => {
    await expect(extractPdfText(new Uint8Array(Buffer.from("not a pdf")))).rejects.toBeInstanceOf(PdfInputError);
    await expect(extractPdfText(new Uint8Array(Buffer.from("%PDF-1.4\n1 0 obj << >>\nendobj")))).rejects.toBeInstanceOf(PdfInputError);
  });
});

describe("report text mapper", () => {
  it("maps a synthetic bureau report into the shared schema and warns on missing fields", () => {
    const result = mapReportText(sampleText);
    expect(result.report.bureau).toBe("CIBIL");
    expect(result.report.score).toBe(720);
    expect(result.report.reportDate).toBe("2026-05-15");
    expect(result.report.accounts).toHaveLength(1);
    expect(result.report.accounts[0]).toMatchObject({
      lender: "Sample Bank",
      type: "CREDIT_CARD",
      currentBalance: 18000,
      creditLimit: 100000,
      accountNumberMasked: "XXXX9012",
    });
    expect(result.report.enquiries).toHaveLength(1);
    expect(result.parseWarnings).toHaveLength(0);
  });

  it("uses masked text for the AI fallback and rejects invented amounts", async () => {
    const text = "CIBIL report\nName: Sample Borrower\nAccounts Details\nSample Bank credit card account. Balance INR 18,000.";
    let promptSeen = "";
    const result = await recoverAccountsWithAI(text, "Sample Borrower", "2026-01-01", async (prompt) => {
      promptSeen = prompt;
      return JSON.stringify({ accounts: [{ lender: "Sample Bank", type: "CREDIT_CARD", currentBalance: 18000 }] });
    });
    expect(promptSeen).not.toContain("Sample Borrower");
    expect(result?.[0]).toMatchObject({ lender: "Sample Bank", currentBalance: 18000, accountNumberMasked: "UNKNOWN-ACCOUNT-A" });
    const invented = await recoverAccountsWithAI(text, "Sample Borrower", "2026-01-01", async () =>
      JSON.stringify({ accounts: [{ lender: "Sample Bank", type: "CREDIT_CARD", currentBalance: 99999 }] }));
    expect(invented).toBeUndefined();
  });
});
