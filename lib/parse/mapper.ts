import { randomUUID } from "node:crypto";
import { ReportSchema, type Account, type Report } from "../schema";

type Bureau = Report["bureau"];
export const REPORT_MAPPER_VERSION = 3;

export type MappedReport = { report: Report; parseWarnings: string[] };

function firstMatch(text: string, patterns: RegExp[]): string | undefined {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

export function normalizeDate(raw?: string): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  const iso = value.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  const local = value.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  let year: number; let month: number; let day: number;
  if (iso) [, year, month, day] = iso.map(Number) as [number, number, number, number];
  else if (local) {
    day = Number(local[1]);
    month = Number(local[2]);
    year = Number(local[3]);
    if (year < 100) year += 2000;
  } else return undefined;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return undefined;
  return parsed.toISOString().slice(0, 10);
}

function reportDateFrom(text: string, warnings: string[]): string {
  const raw = firstMatch(text, [/(?:report\s+date|date\s+of\s+report|generated\s+on|as\s+of)\s*[:\-]?\s*([^\n\r]+)/i]);
  const date = normalizeDate(raw);
  if (date) return date;
  warnings.push("Report date was not clear; today’s date is used as a placeholder.");
  return new Date().toISOString().slice(0, 10);
}

function bureauFrom(text: string): Bureau {
  const normalized = text.toUpperCase();
  if (/\bCIBIL\b|TRANSUNION CIBIL/.test(normalized)) return "CIBIL";
  if (/\bCRIF\b/.test(normalized)) return "CRIF";
  if (/\bEXPERIAN\b/.test(normalized)) return "EXPERIAN";
  if (/\bEQUIFAX\b/.test(normalized)) return "EQUIFAX";
  return "UNKNOWN";
}

function accountType(raw: string): Account["type"] {
  const value = raw.toLowerCase();
  if (value.includes("credit") && value.includes("card")) return "CREDIT_CARD";
  if (value.includes("home") || value.includes("mortgage")) return "HOME_LOAN";
  if (value.includes("auto") || value.includes("vehicle")) return "AUTO_LOAN";
  if (value.includes("personal")) return "PERSONAL_LOAN";
  if (value.includes("education")) return "EDUCATION_LOAN";
  if (value.includes("consumer")) return "CONSUMER_LOAN";
  return "OTHER";
}

function amountField(block: string, labels: string[]): number | undefined {
  const escaped = labels.join("|");
  const raw = firstMatch(block, [new RegExp(`(?:${escaped})\\s*[:\\-]?\\s*(?:INR|Rs\\.?|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)`, "i")]);
  if (!raw) return undefined;
  const value = Number(raw.replace(/,/g, ""));
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

function accountReference(raw?: string, index = 1): string {
  if (!raw) return `UNKNOWN-ACCOUNT-${String.fromCharCode(64 + Math.min(26, index))}`;
  const clean = raw.replace(/[^A-Za-z0-9X*]/g, "");
  if (/[X*]/i.test(clean)) return clean;
  return `XXXX${clean.slice(-4)}`;
}

const monthNumbers: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };

function parsePaymentHistory(block: string): Account["paymentHistory"] {
  const rows = new Map<string, number>();
  const pattern = /^\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(20\d{2})\s+(STD|\d{1,3})\s*$/gim;
  for (const match of block.matchAll(pattern)) {
    const month = `${match[2]}-${monthNumbers[match[1].toLowerCase()]}`;
    rows.set(month, match[3].toUpperCase() === "STD" ? 0 : Number(match[3]));
  }
  return [...rows].map(([month, dpd]) => ({ month, dpd })).sort((left, right) => left.month.localeCompare(right.month));
}

function joinDetachedLabels(text: string): string {
  const labels = [
    "Name", "Consumer Name", "Customer Name", "Account Type", "Facility Type", "Member Name", "Account Number", "Ownership",
    "Credit Limit", "High Credit", "Current Balance", "Cash Limit", "Amount Overdue", "Rate of Interest", "Repayment Tenure",
    "EMI Amount", "Payment Frequency", "Actual Payment Amount", "Date Opened / Disbursed", "Date Opened", "Date Closed",
    "Date of Last Payment", "Date Reported And Certified", "Date of Enquiry", "Enquiry Date", "Enquiry Purpose", "Purpose",
    "ID Number", "Date Of Birth", "Report Date",
  ];
  const labelOnly = (value: string) => labels.some((label) => value.trim().toLowerCase() === label.toLowerCase());
  const lines = text.replace(/\t+/g, "\n").split(/\r?\n/);
  const joined: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const current = lines[index];
    const label = labels.find((candidate) => current.trim().toLowerCase() === candidate.toLowerCase());
    const next = lines[index + 1]?.trim();
    if (label && next && !labelOnly(next) && !/^(?:OPEN ACCOUNTS|CLOSED ACCOUNTS|ALL ACCOUNTS|ACCOUNT DETAILS|PAYMENT STATUS|ENQUIRY DETAILS)$/i.test(next)) {
      joined.push(`${label}: ${next}`);
      index += 1;
    } else {
      joined.push(current.replace(/^(\s*(?:Account Type|Facility Type|Member Name|Account Number|Credit Limit|High Credit|Current Balance|Amount Overdue|Date Opened \/ Disbursed|Date of Enquiry|Enquiry Purpose))\s+(.+)$/i, "$1: $2"));
    }
  }
  return joined.join("\n");
}

function accountBlocks(text: string): Array<{ text: string; closed: boolean }> {
  const allAccountsMatch = /\bALL ACCOUNTS\b/i.exec(text);
  const sectionStart = allAccountsMatch?.index ?? 0;
  const afterAccounts = text.slice(sectionStart);
  const enquiryOffset = /\bENQUIRY DETAILS\b/i.exec(afterAccounts)?.index;
  const accountText = afterAccounts.slice(0, enquiryOffset ?? afterAccounts.length);
  const memberStarts = [...accountText.matchAll(/^\s*Member\s+Name\s*:\s*[^\r\n]+/gim)].map((match) => match.index ?? 0);
  if (allAccountsMatch && memberStarts.length) {
    return memberStarts.slice(0, 500).map((start, index) => ({
      text: accountText.slice(start, memberStarts[index + 1] ?? accountText.length),
      closed: accountText.lastIndexOf("CLOSED ACCOUNTS", start) > accountText.lastIndexOf("OPEN ACCOUNTS", start),
    })).filter((block) => /(?:Account|Facility)\s+Type\s*:/i.test(block.text));
  }
  const starts = [...text.matchAll(/^\s*(?:Account\s+Type|Facility\s+Type)\s*[:\-]\s*[^\r\n]*/gim)].map((match) => match.index ?? 0);
  return starts.slice(0, 500).map((start, index) => ({ text: text.slice(start, starts[index + 1] ?? text.length), closed: false }));
}

function parseAccounts(text: string, reportDate: string, warnings: string[]): Account[] {
  const blocks = accountBlocks(text);
  const accounts = blocks.map(({ text: block, closed }, index): Account => {
    const rawType = firstMatch(block, [/^\s*(?:Account\s+Type|Facility\s+Type)\s*[:\-]\s*([^\n\r]+)/im]) ?? "Other";
    const type = accountType(rawType);
    const lender = firstMatch(block, [/(?:member\s+name|lender|bank|financial\s+institution)\s*[:\-]\s*([^\n\r]+)/i]) ?? "[LENDER NOT IDENTIFIED]";
    if (lender.startsWith("[")) warnings.push(`Account ${index + 1}: lender name was not clear.`);
    const rawOpened = firstMatch(block, [/(?:date\s+opened\s*\/\s*disbursed|date\s+opened|open\s+date|opened\s+on)\s*[:\-]?\s*([^\n\r]+)/i]);
    const openedOn = normalizeDate(rawOpened) ?? reportDate;
    if (!rawOpened || !normalizeDate(rawOpened)) warnings.push(`Account ${index + 1}: open date is estimated from the report date.`);
    const rawClosed = firstMatch(block, [/(?:date\s+closed|closed\s+on|close\s+date)\s*[:\-]?\s*([^\n\r]+)/i]);
    const closedOn = normalizeDate(rawClosed);
    const currentBalance = amountField(block, ["current balance", "balance"]);
    if (currentBalance === undefined) warnings.push(`Account ${index + 1}: balance was not clear and is set to zero.`);
    const creditLimit = amountField(block, ["credit limit", "sanctioned amount", "high credit"]);
    const overdueAmount = amountField(block, ["amount overdue", "overdue amount", "overdue"]);
    const rawStatus = firstMatch(block, [/(?:account\s+status|status)\s*[:\-]\s*([^\n\r]+)/i])?.toLowerCase() ?? "active";
    const status: Account["status"] = rawStatus.includes("written off") ? "WRITTEN_OFF" : rawStatus.includes("settled") ? "SETTLED" : rawStatus.includes("closed") || closed ? "CLOSED" : rawStatus.includes("suspend") ? "SUSPENDED" : "ACTIVE";
    const rawAccountRef = firstMatch(block, [/(?:account\s*(?:number|no\.?|#)|member\s+account\s+number)\s*[:\-]?\s*([A-Za-z0-9X*\-]+)/i]);
    if (!rawAccountRef) warnings.push(`Account ${index + 1}: account reference is unavailable and stays masked.`);
    const paymentHistory = parsePaymentHistory(block);
    if (paymentHistory.length === 0) warnings.push(`Account ${index + 1}: payment history was not mapped. Review late-payment details manually.`);
    return {
      id: `uploaded-account-${String.fromCharCode(65 + index % 26)}-${index + 1}`,
      lender,
      type,
      secured: ["HOME_LOAN", "AUTO_LOAN", "EDUCATION_LOAN"].includes(type),
      openedOn,
      ...(closedOn ? { closedOn } : {}),
      ...(creditLimit !== undefined ? { creditLimit } : {}),
      currentBalance: currentBalance ?? 0,
      overdueAmount: overdueAmount ?? 0,
      status,
      paymentHistory,
      accountNumberMasked: accountReference(rawAccountRef, index + 1),
    };
  });
  if (accounts.length === 0) warnings.push("No account sections were identified. Review the uploaded report or try another text-based credit report PDF.");
  return accounts;
}

function parseEnquiries(text: string, warnings: string[]): Report["enquiries"] {
  const section = /\bENQUIRY DETAILS\b/i.exec(text);
  const source = section ? text.slice(section.index) : text;
  const starts = [...source.matchAll(/^\s*(?:Enquiry\s+Date|Date\s+of\s+Enquiry)\s*[:\-]?/gim)].map((match) => match.index ?? 0);
  const blocks = starts.map((start, index) => {
    const previousMember = source.lastIndexOf("Member Name:", start);
    return source.slice(previousMember >= 0 ? previousMember : start, starts[index + 1] ?? source.length);
  });
  const enquiries = blocks.flatMap((block) => {
    const date = normalizeDate(firstMatch(block, [/(?:Enquiry\s+Date|Date\s+of\s+Enquiry)\s*[:\-]?\s*([^\n\r]+)/i]));
    const lender = firstMatch(block, [/(?:lender|member\s+name)\s*[:\-]\s*([^\n\r]+)/i]);
    const purpose = firstMatch(block, [/(?:purpose|enquiry\s+type|enquiry\s+purpose)\s*[:\-]\s*([^\n\r]+)/i]);
    if (!date || !lender || !purpose) {
      warnings.push("An enquiry entry could not be mapped completely.");
      return [];
    }
    return [{ date, lender, purpose }];
  });
  return enquiries;
}

export function mapReportText(text: string): MappedReport {
  const warnings: string[] = [];
  const normalizedText = joinDetachedLabels(text);
  const boundedText = normalizedText.slice(0, 2_000_000);
  if (boundedText.length !== normalizedText.length) warnings.push("Only the first part of this report was read.");
  const reportDate = reportDateFrom(boundedText, warnings);
  const rawScore = firstMatch(boundedText, [/(?:your\s+)?(?:credit\s+score|cibil\s+score|bureau\s+score|score)\s*(?:is\s*)?[:\-]?\s*(\d{3})/i]);
  const scoreValue = rawScore ? Number(rawScore) : null;
  const score = scoreValue !== null && scoreValue >= 300 && scoreValue <= 900 ? scoreValue : null;
  if (score === null) warnings.push("Credit score was not identified.");
  const name = firstMatch(boundedText, [/^(?:consumer\s+name|customer\s+name|name)\s*[:\-]\s*([^\n\r]+)/im]) ?? "[Name not identified]";
  if (name.startsWith("[")) warnings.push("Name was not identified.");
  const accounts = parseAccounts(boundedText, reportDate, warnings);
  const enquiries = parseEnquiries(boundedText, warnings);
  if (!/enquir(?:y|ies)|inquir(?:y|ies)/i.test(boundedText)) warnings.push("No enquiry section was identified.");
  const candidate = {
    _id: `report-${randomUUID()}`,
    userId: "anonymous",
    source: "pdf",
    bureau: bureauFrom(boundedText),
    reportDate,
    score,
    profile: { name },
    accounts,
    enquiries,
    createdAt: new Date().toISOString(),
    parseWarnings: [...new Set(warnings)],
  };
  const parsed = ReportSchema.safeParse(candidate);
  if (!parsed.success) throw new Error("Mapped report did not pass report validation.");
  return { report: parsed.data, parseWarnings: parsed.data.parseWarnings ?? [] };
}
