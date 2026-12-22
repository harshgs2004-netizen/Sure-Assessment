import { bandFor, rateImpactRange } from "../finance/rateBands";
import type { Action, Report } from "../schema";
import { RANKING_WEIGHTS } from "./config";
import { accountUtilisation } from "./impact";
import { generateActions } from "./generate";

type Draft = Omit<Action, "priority" | "rupeeImpact"> & { priority?: number };

function bandUnlocks(report: Report, action: Draft): boolean {
  if (report.score === null || action.scoreImpact[0] === action.scoreImpact[1]) return false;
  const fromBand = bandFor(report.score).min;
  const lowBand = bandFor(Math.min(900, report.score + action.scoreImpact[0])).min;
  const highBand = bandFor(Math.min(900, report.score + action.scoreImpact[1])).min;
  return lowBand !== highBand || fromBand !== highBand;
}

function rupeeImpactFor(report: Report, action: Draft): Action["rupeeImpact"] {
  const homeLoan = report.profile.homeLoan;
  if (!homeLoan || report.score === null) return undefined;
  const result = rateImpactRange({
    principal: homeLoan.amount,
    months: homeLoan.tenureMonths,
    score: report.score,
    scoreImpact: action.scoreImpact,
  });
  const baselineBand = bandFor(report.score).min;
  const crossesBand = result.min.bandTo.min !== baselineBand || result.max.bandTo.min !== baselineBand;
  if (!crossesBand) return undefined;
  const min = Math.max(0, Math.min(result.min.interestDiff, result.max.interestDiff));
  const max = Math.max(0, result.min.interestDiff, result.max.interestDiff);
  return { interestSavedMin: min, interestSavedMax: max };
}

function priorityFor(report: Report, action: Draft): number {
  const avgScoreImpact = (action.scoreImpact[0] + action.scoreImpact[1]) / 2;
  return (
    action.urgency * RANKING_WEIGHTS.urgency +
    avgScoreImpact / RANKING_WEIGHTS.scoreImpactDivisor -
    action.effort +
    (bandUnlocks(report, action) ? RANKING_WEIGHTS.bandUnlockBonus : 0)
  );
}

function withMonthlySurplus(action: Draft, surplus?: number, startMonth = 1): Draft {
  // Overdues are due now and cannot be represented as a future budget plan.
  if (action.type !== "PAYDOWN" || surplus === undefined) return action;
  if (surplus <= 0) throw new RangeError("Monthly surplus must be a positive amount.");
  const amount = Number(action.params.payNeeded ?? action.params.totalNeeded ?? action.params.overdueAmount ?? 0);
  const schedule: number[] = [];
  let remaining = amount;
  while (remaining > 0) {
    const monthlyPayment = Math.min(surplus, remaining);
    schedule.push(monthlyPayment);
    remaining -= monthlyPayment;
  }
  return {
    ...action,
    params: { ...action.params, startMonth, monthsNeeded: Math.max(1, schedule.length), monthlyPlan: JSON.stringify(schedule.length ? schedule : [0]) },
  };
}

function removeConflicts(actions: Draft[]): Draft[] {
  const hasCardPaydown = actions.some((action) => action.type === "PAYDOWN" && action.accountId);
  const hasCriticalPaymentIssue = actions.some(
    (action) => action.type === "CLEAR_OVERDUE" || (action.type === "AUTOPAY" && action.scoreImpact[0] >= 20),
  );
  const hasHighEnquiries = actions.some((action) => action.type === "PAUSE_ENQUIRIES" && Number(action.params.enquiryCount) >= 5);
  const seen = new Set<string>();

  return actions.filter((action) => {
    if (action.id === "PAYDOWN-OVERALL" && hasCardPaydown) return false;
    if (action.type === "REPRICE_REQUEST" && hasCriticalPaymentIssue) return false;
    if (action.type === "DIVERSIFY_MIX" && hasHighEnquiries) return false;
    const identity = `${action.type}:${action.accountId ?? action.id}`;
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

function tieBreak(action: Draft): number {
  if (action.type === "PAYDOWN" && typeof action.params.currentUtilisation === "number") {
    return action.params.currentUtilisation;
  }
  return 0;
}

export function rankActions(
  report: Report,
  monthlySurplus?: number,
  findingResponses: Record<string, import("../schema").Finding["userResponse"]> = {},
): Action[] {
  const ordered = removeConflicts(generateActions(report, monthlySurplus, findingResponses))
    .map((action) => {
      return { ...action, priority: priorityFor(report, action) };
    })
    .sort((left, right) => {
      if (left.type === "CLEAR_OVERDUE" && right.type !== "CLEAR_OVERDUE") return -1;
      if (right.type === "CLEAR_OVERDUE" && left.type !== "CLEAR_OVERDUE") return 1;
      return right.priority! - left.priority! || tieBreak(right) - tieBreak(left) || left.id.localeCompare(right.id);
    })
    .slice(0, 5);
  let nextBudgetMonth = 1;
  const ranked = ordered.map((action) => {
      const updated = withMonthlySurplus(action, monthlySurplus, nextBudgetMonth);
      if (updated.type === "PAYDOWN" && typeof updated.params.monthsNeeded === "number") {
        nextBudgetMonth += updated.params.monthsNeeded;
      }
      const { priority = 0, ...details } = action;
      return { ...details, ...updated, priority, rupeeImpact: rupeeImpactFor(report, updated) } as Action;
    });
  return ranked;
}
