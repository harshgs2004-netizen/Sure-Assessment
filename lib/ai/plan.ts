import type { Action, Report } from "../schema";
import { templatePlan } from "../actions/template";
import { maskForAI } from "./mask";
import { generateStructuredText } from "./client";
import { planPrompt } from "./prompts";
import { validatePlanOutput, type PlanResponse } from "./validate";

const PLAN_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    plan: {
      type: "array",
      items: {
        type: "object",
        properties: {
          actionId: { type: "string" },
          title: { type: "string" },
          why: { type: "string" },
          steps: { type: "array", items: { type: "string" } },
          timeframe: { type: "string" },
        },
        required: ["actionId", "title", "why", "steps", "timeframe"],
      },
    },
    summary: { type: "string" },
  },
  required: ["plan", "summary"],
};

export type PlanGenerator = (prompt: string, schema?: Record<string, unknown>) => Promise<string>;
export type GeneratedPlan = PlanResponse & { source: "gemini" | "template"; attempts: number };

export async function generatePlanWithFallback(
  actions: Action[],
  report: Report,
  monthlySurplus?: number,
  generate: PlanGenerator = generateStructuredText,
): Promise<GeneratedPlan> {
  const fallback = templatePlan(actions, report);
  const actionIds = actions.map((action) => action.id);
  if (actions.length === 0 || !process.env.GEMINI_API_KEY) {
    return { ...fallback, source: "template", attempts: 0 };
  }

  const facts = {
    monthlySurplus: monthlySurplus ?? null,
    allowedStepCount: [2, 3],
    actionCount: actions.length,
    actions: actions.map((action) => ({
      actionId: action.id,
      type: action.type,
      params: action.params,
      scoreImpact: action.scoreImpact,
      rupeeImpact: action.rupeeImpact,
    })),
  };
  const masked = maskForAI(facts, [
    report.profile.name,
    report.profile.panMasked ?? "",
    ...report.accounts.map((account) => account.accountNumberMasked),
  ]).value;
  const prompt = planPrompt(masked);

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let raw: string;
    try {
      raw = await generate(prompt, PLAN_JSON_SCHEMA);
    } catch {
      // A transport/API failure is not fixed by repeating the same request.
      return { ...fallback, source: "template", attempts: attempt };
    }
    try {
      const result = validatePlanOutput(raw, actionIds, masked);
      return { ...result, source: "gemini", attempts: attempt };
    } catch {
      // Retry once when model output fails our safety or shape checks.
    }
  }
  return { ...fallback, source: "template", attempts: 2 };
}
