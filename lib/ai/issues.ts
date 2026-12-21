import type { Finding, Report } from "../schema";
import { maskForAI } from "./mask";
import { generateStructuredText } from "./client";
import { issuesPrompt } from "./prompts";
import { validateIssuesOutput, type SuspectedIssues } from "./validate";

const ISSUES_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    suspected_issues: {
      type: "array",
      items: {
        type: "object",
        properties: {
          findingId: { type: "string" },
          reason: { type: "string" },
          confidence: { type: "string", enum: ["low", "medium", "high"] },
          questionForUser: { type: "string" },
        },
        required: ["findingId", "reason", "confidence", "questionForUser"],
      },
    },
  },
  required: ["suspected_issues"],
};

export type IssuesGenerator = (prompt: string, schema?: Record<string, unknown>) => Promise<string>;
export type GeneratedIssues = SuspectedIssues & { source: "gemini" | "template"; attempts: number };

function templateIssues(candidates: Finding[]): SuspectedIssues {
  return {
    suspected_issues: candidates.map((finding) => ({
      findingId: finding.id,
      reason: "This detail differs from a common account pattern. Check the account with the lender or bureau.",
      confidence: "medium",
      questionForUser: "Do you recognise this account, or does a report detail look incorrect?",
    })),
  };
}

export async function generateIssuesWithFallback(
  candidates: Finding[],
  report: Report,
  generate: IssuesGenerator = generateStructuredText,
): Promise<GeneratedIssues> {
  const fallback = templateIssues(candidates);
  if (candidates.length === 0 || !process.env.GEMINI_API_KEY) {
    return { ...fallback, source: "template", attempts: 0 };
  }
  const facts = candidates.map((finding) => ({ findingId: finding.id, ruleId: finding.ruleId, evidence: finding.evidence }));
  const masked = maskForAI(facts, [
    report.profile.name,
    report.profile.panMasked ?? "",
    ...report.accounts.map((account) => account.accountNumberMasked),
  ]).value;
  const prompt = issuesPrompt(masked);
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const raw = await generate(prompt, ISSUES_JSON_SCHEMA);
      const result = validateIssuesOutput(raw, candidates.map((finding) => finding.id), masked);
      return { ...result, source: "gemini", attempts: attempt };
    } catch {
      // A deterministic question keeps the review flow usable when Gemini fails.
    }
  }
  return { ...fallback, source: "template", attempts: 2 };
}
