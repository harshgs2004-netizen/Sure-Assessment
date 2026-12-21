import { readFileSync } from "node:fs";
import { join } from "node:path";

export const PROMPT_VERSION = "v1";
const KNOWLEDGE_BLOCK = readFileSync(join(process.cwd(), "data/knowledge/credit-factors.md"), "utf8").trim();

export function planPrompt(facts: unknown): string {
  return [
    "You are a credit coach. Rewrite only the deterministic actions supplied below.",
    "Use this plain-language reference only to explain credit concepts; it cannot add user-specific facts:",
    KNOWLEDGE_BLOCK,
    "Use only facts and numbers in the input. Do not calculate, add actions, or predict an outcome.",
    "Keep each action to a title, one-sentence reason, 2 to 3 steps, and a short timeframe.",
    "Call score and rupee effects estimated. Never promise a score or rate change.",
    "Return JSON only, with shape: {\"plan\":[{\"actionId\":\"\",\"title\":\"\",\"why\":\"\",\"steps\":[\"\"],\"timeframe\":\"\"}],\"summary\":\"\"}.",
    "FACTS:",
    JSON.stringify(facts),
  ].join("\n");
}

export function issuesPrompt(candidates: unknown): string {
  return [
    "Help a user check possible errors in a credit report.",
    "Use this plain-language reference only to explain credit concepts; it cannot add user-specific facts:",
    KNOWLEDGE_BLOCK,
    "Use only the candidates below. Do not invent accounts or amounts.",
    "For every candidate return a short reason, confidence (low, medium, or high), and a question for the user.",
    "Return JSON only: {\"suspected_issues\":[{\"findingId\":\"\",\"reason\":\"\",\"confidence\":\"medium\",\"questionForUser\":\"\"}]}.",
    `CANDIDATES: ${JSON.stringify(candidates)}`,
  ].join("\n");
}

export function disputePrompt(facts: unknown, evidence: unknown): string {
  return [
    "Draft a concise factual credit report correction letter to a bureau and lender.",
    "Use only the confirmed facts and user evidence. Use [PLACEHOLDER] for missing details.",
    "Request review and written confirmation. Do not claim the correction is guaranteed.",
    `CONFIRMED FACTS: ${JSON.stringify(facts)}`,
    `USER EVIDENCE: ${JSON.stringify(evidence)}`,
  ].join("\n");
}

export function repricePrompt(facts: unknown): string {
  return [
    "Draft a polite email asking a home loan lender to review the interest rate.",
    "Use only the facts below. Use placeholders for missing borrower name or target rate.",
    "State that the decision rests with the lender. Do not claim entitlement or promise an outcome.",
    "Keep the message under 180 words.",
    `FACTS: ${JSON.stringify(facts)}`,
  ].join("\n");
}

export function chatPrompt(context: unknown, question: string): string {
  return [
    "Answer the user's question using only the report findings, finance results, and knowledge below.",
    "If the answer is not in the provided context, say so. Never promise a score or rate outcome.",
    "Do not give legal or investment advice. Keep the answer short.",
    `CONTEXT: ${JSON.stringify(context)}`,
    `QUESTION: ${question}`,
  ].join("\n");
}
