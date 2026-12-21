import type { Finding, Report } from "../schema";
import { analyseReport } from "../analyse";
import { generateStructuredText, AI_MODEL_STRONG } from "./client";
import { disputePrompt, repricePrompt } from "./prompts";
import { maskForAI, unmaskFromServer } from "./mask";
import { validateDraftText } from "./validate";

export type LetterDraft = { text: string; placeholders: string[]; source: "gemini" | "template" };
export type DisputeEvidence = { incorrect: string; correct: string; date?: string; notes?: string };

function placeholders(text: string): string[] {
  return [...new Set(Array.from(text.matchAll(/\[([^\]]+)\]/g), (match) => match[1]))];
}

async function generateDraft(promptForFacts: (facts: unknown) => string, facts: unknown, fallback: string, sensitive: string[]): Promise<LetterDraft> {
  const masked = maskForAI(facts, sensitive);
  const prompt = promptForFacts(masked.value);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let raw: string;
    try {
      raw = await generateStructuredText(prompt, undefined, AI_MODEL_STRONG);
    } catch {
      break;
    }
    try {
      const validated = validateDraftText(raw, masked.value);
      const text = unmaskFromServer(validated, masked.unmaskMap);
      return { text, placeholders: placeholders(text), source: "gemini" };
    } catch {
      // Retry once when generated wording contains unsupported facts or promises.
    }
  }
  return { text: fallback, placeholders: placeholders(fallback), source: "template" };
}

export async function disputeLetter(report: Report, finding: Finding, evidence: DisputeEvidence): Promise<LetterDraft> {
  const account = finding.accountId ? report.accounts.find((item) => item.id === finding.accountId) : undefined;
  const facts = {
    accountRef: account?.accountNumberMasked ?? "[ACCOUNT REFERENCE]",
    lender: account?.lender ?? "[LENDER NAME]",
    reportDate: report.reportDate,
    issue: finding.title,
    reportedStatus: account?.status ?? "[REPORTED STATUS]",
    reportedBalance: account?.currentBalance ?? null,
  };
  const fallback = [
    "Subject: Request to review a credit report entry",
    "",
    "Dear [CREDIT BUREAU OR LENDER],",
    "",
    `I am requesting a review of account ${facts.accountRef} with ${facts.lender}, shown in my credit report dated ${facts.reportDate}. The entry is described as: ${facts.issue}.`,
    `What appears incorrect: ${evidence.incorrect || "[WHAT IS INCORRECT]"}.`,
    `The report should show: ${evidence.correct || "[CORRECT INFORMATION]"}.`,
    evidence.date ? `Relevant date: ${evidence.date}.` : "Relevant date: [DATE].",
    "Please investigate this entry, correct the report if appropriate, and send written confirmation of the outcome.",
    "",
    "Sincerely,",
    "[BORROWER NAME]",
  ].join("\n");
  return generateDraft((masked) => {
    const safe = masked as { facts: unknown; evidence: unknown };
    return disputePrompt(safe.facts, safe.evidence);
  }, { facts, evidence }, fallback, [
    report.profile.name,
    report.profile.panMasked ?? "",
    ...(account ? [account.accountNumberMasked] : []),
  ]);
}

export async function repriceLetter(report: Report): Promise<LetterDraft | null> {
  const loan = report.profile.homeLoan;
  if (!loan || loan.kind !== "existing" || loan.currentRatePct === undefined || report.score === null) return null;
  const account = report.accounts.find((item) => item.type === "HOME_LOAN");
  const opportunity = analyseReport(report).finance.reprice;
  if (!opportunity) return null;
  const homeHistory = account?.paymentHistory ?? [];
  const facts = {
    lender: loan.lender ?? account?.lender ?? "[LENDER NAME]",
    loanRefMasked: account?.accountNumberMasked ?? "[LOAN REFERENCE]",
    currentRatePct: loan.currentRatePct,
    bandRatePct: opportunity.bandRatePct,
    gapPct: opportunity.gapPct,
    score: report.score,
    reportDate: report.reportDate,
    repaymentNote: homeHistory.length > 0 && homeHistory.every((entry) => entry.dpd === 0)
      ? "No late payments appear in the supplied home loan history."
      : "Please review the repayment history on file.",
  };
  const fallback = [
    "Subject: Request to review my home loan interest rate",
    "",
    "Dear [LENDER NAME],",
    "",
    `I would like to request a review of the interest rate on my home loan, reference ${facts.loanRefMasked}. My current rate is ${facts.currentRatePct}% and my latest credit score is ${facts.score} (report dated ${facts.reportDate}).`,
    `The rate for my score band is ${facts.bandRatePct}% (illustrative), a gap of ${facts.gapPct} percentage points.`,
    facts.repaymentNote,
    "Please let me know whether a rate review is available and what documents you need. [TARGET RATE]",
    "The lender makes the final decision on any rate change.",
    "",
    "Regards,",
    "[BORROWER NAME]",
  ].join("\n");
  return generateDraft(repricePrompt, facts, fallback, [
    report.profile.name,
    report.profile.panMasked ?? "",
    ...(account ? [account.accountNumberMasked] : []),
  ]);
}
