import { z } from "zod";

export const PlanItemSchema = z.object({
  actionId: z.string().min(1),
  title: z.string().min(1),
  why: z.string().min(1),
  steps: z.array(z.string().min(1)).min(2).max(3),
  timeframe: z.string().min(1),
});

export const PlanResponseSchema = z.object({
  plan: z.array(PlanItemSchema),
  summary: z.string().min(1),
});

export const SuspectedIssuesSchema = z.object({
  suspected_issues: z.array(z.object({
    findingId: z.string().min(1),
    reason: z.string().min(1),
    confidence: z.enum(["low", "medium", "high"]),
    questionForUser: z.string().min(1),
  })),
});

export type PlanResponse = z.infer<typeof PlanResponseSchema>;
export type SuspectedIssues = z.infer<typeof SuspectedIssuesSchema>;

const promisePattern = /\b(guarantee(?:d|s)?|promise(?:d|s)?|will\s+(?:raise|increase|improve|save|reduce|lower)|certain\s+to|ensure(?:s|d)?)\b/i;
const numberPattern = /(?<![A-Za-z])\d[\d,]*(?:\.\d+)?\s*%?/g;

function cleanJson(raw: string): string {
  return raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
}

function normaliseNumber(token: string): string {
  return token.replace(/,/g, "").replace(/%/g, "").trim().replace(/^0+(?=\d)/, "");
}

function numericTokens(value: string): string[] {
  return value.match(numberPattern)?.map(normaliseNumber) ?? [];
}

export function assertGroundedNumbers(text: string, facts: unknown): void {
  const allowed = new Set(numericTokens(JSON.stringify(facts)));
  const invented = numericTokens(text).filter((number) => !allowed.has(number));
  if (invented.length > 0) throw new Error(`Output contains a number not found in input facts: ${invented[0]}.`);
}

function assertNoPromises(text: string): void {
  const match = text.match(promisePattern);
  if (match) throw new Error(`Output contains promise language: ${match[0]}.`);
}

export function validatePlanOutput(raw: string, actionIds: string[], facts: unknown): PlanResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanJson(raw));
  } catch {
    throw new Error("Output is not valid JSON.");
  }
  const result = PlanResponseSchema.safeParse(parsed);
  if (!result.success) throw new Error("Output does not match the action plan format.");
  const allowedIds = new Set(actionIds);
  if (result.data.plan.some((item) => !allowedIds.has(item.actionId))) {
    throw new Error("Output references an action ID that was not supplied.");
  }
  const outputText = JSON.stringify(result.data);
  assertGroundedNumbers(outputText, { facts, actionIds, stepCount: [2, 3], actionCount: actionIds.length });
  assertNoPromises(outputText);
  return result.data;
}

export function validateIssuesOutput(raw: string, findingIds: string[], facts: unknown): SuspectedIssues {
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanJson(raw));
  } catch {
    throw new Error("Output is not valid JSON.");
  }
  const result = SuspectedIssuesSchema.safeParse(parsed);
  if (!result.success) throw new Error("Output does not match the suspected issue format.");
  const allowedIds = new Set(findingIds);
  if (result.data.suspected_issues.some((item) => !allowedIds.has(item.findingId))) {
    throw new Error("Output references a finding ID that was not supplied.");
  }
  const outputText = JSON.stringify(result.data);
  assertGroundedNumbers(outputText, { facts, findingIds });
  assertNoPromises(outputText);
  return result.data;
}

export function validateDraftText(text: string, facts: unknown): string {
  const cleaned = text.trim();
  if (cleaned.length === 0) throw new Error("Draft is empty.");
  assertGroundedNumbers(cleaned, facts);
  assertNoPromises(cleaned);
  return cleaned;
}
