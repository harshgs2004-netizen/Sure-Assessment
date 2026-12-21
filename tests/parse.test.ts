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
    expect(result.parseWarnings).toEqual(["Account 1: payment history was not mapped. Review late-payment details manually."]);
  });

  it("maps a CIBIL visual-order PDF where labels and values are on separate lines", () => {
    const visualOrderText = [
      "CIBIL Score Report", "724", "Your CIBIL Score is 724 as of Date: 15/05/2026", "PERSONAL DETAILS", "Name", "Sample Person",
      "ALL ACCOUNTS", "OPEN ACCOUNTS", "Member Name", "Sample Bank", "Account Type", "Credit Card", "Account Number", "123456789012",
      "Credit Limit", "₹ 100,000", "Current Balance", "₹ 18,000", "Amount Overdue", "₹ 0", "Date Opened / Disbursed", "10/01/2020",
      "PAYMENT STATUS", "Payment History", "Dec 2025 STD", "Jan 2026 030", "STD: Standard",
      "CLOSED ACCOUNTS", "Member Name", "Old Bank", "Account Type", "Personal Loan", "Account Number", "PL1234567890",
      "High Credit", "₹ 200,000", "Current Balance", "₹ 0", "Amount Overdue", "₹ 0", "Date Opened / Disbursed", "10/01/2020",
      "Date Closed", "10/01/2024", "ENQUIRY DETAILS", "Member Name", "Sample Bank", "Date of Enquiry", "10/04/2026",
      "Enquiry Purpose", "Credit Card",
    ].join("\n");
    const result = mapReportText(visualOrderText);
    expect(result.report.score).toBe(724);
    expect(result.report.profile.name).toBe("Sample Person");
    expect(result.report.accounts).toHaveLength(2);
    expect(result.report.accounts[0]).toMatchObject({ lender: "Sample Bank", type: "CREDIT_CARD", currentBalance: 18000, creditLimit: 100000, accountNumberMasked: "XXXX9012" });
    expect(result.report.accounts[0].paymentHistory).toEqual([{ month: "2025-12", dpd: 0 }, { month: "2026-01", dpd: 30 }]);
    expect(result.report.accounts[1]).toMatchObject({ lender: "Old Bank", type: "PERSONAL_LOAN", status: "CLOSED", closedOn: "2024-01-10" });
    expect(result.report.enquiries).toEqual([{ date: "2026-04-10", lender: "Sample Bank", purpose: "Credit Card" }]);
    expect(result.parseWarnings).not.toContain("Credit score was not identified.");
    expect(result.parseWarnings).not.toContain("Name was not identified.");
    expect(result.parseWarnings).not.toContain("No account sections were identified. Review the report or try a sample profile.");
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
