import { aggregateObligations, clearingGain } from "../finance/foir";
import { bandFor, repriceOpportunity } from "../finance/rateBands";
import { runRules } from "../rules";
import type { Account, Action, Finding, Report } from "../schema";
import { accountUtilisation, crossCardUtilisationImpact, scoreImpactForFinding, utilisationImpact } from "./impact";

const UTILISATION_TARGET = 0.3;

type ActionDraft = Omit<Action, "priority" | "rupeeImpact"> & { priority?: number };

function activeCards(report: Report): Account[] {
  return report.accounts.filter((account) => account.status === "ACTIVE" && account.type === "CREDIT_CARD");
}

function paymentForTarget(balance: number, limit: number): number {
  const thresholdGap = balance - UTILISATION_TARGET * limit;
  return thresholdGap > 0 ? Math.floor(thresholdGap) + 1 : 0;
}

function makeDraft(args: {
  id: string;
  type: Action["type"];
  finding?: Finding;
  accountId?: string;
  params?: Action["params"];
  scoreImpact?: [number, number];
  effort: Action["effort"];
  urgency: Action["urgency"];
}): ActionDraft {
  return {
    id: args.id,
    type: args.type,
    accountId: args.accountId,
    params: args.params ?? {},
    scoreImpact: args.scoreImpact ?? (args.finding ? scoreImpactForFinding(args.finding) : [0, 5]),
    effort: args.effort,
    urgency: args.urgency,
    priority: 0,
    status: "todo",
    updatedAt: "1970-01-01T00:00:00.000Z",
  };
}

function recentLateAccount(report: Report): Account | undefined {
  const endMonth = Number(report.reportDate.slice(0, 4)) * 12 + Number(report.reportDate.slice(5, 7)) - 1;
  return report.accounts
    .map((account) => ({
      account,
      maxDpd: Math.max(0, ...account.paymentHistory
        .filter((payment) => {
          const paymentMonth = Number(payment.month.slice(0, 4)) * 12 + Number(payment.month.slice(5, 7)) - 1;
          return endMonth - paymentMonth >= 1 && endMonth - paymentMonth <= 12;
        })
        .map((payment) => payment.dpd)),
    }))
    .filter(({ maxDpd }) => maxDpd > 0)
    .sort((left, right) => right.maxDpd - left.maxDpd)[0]?.account;
}

function cardPaydowns(report: Report, findings: Finding[]): ActionDraft[] {
  const cardFindings = findings.filter((finding) => finding.ruleId === "UTIL_CARD" && finding.accountId);
  if (cardFindings.length > 0) {
    return cardFindings.flatMap((finding) => {
      const account = report.accounts.find((item) => item.id === finding.accountId);
      if (!account?.creditLimit) return [];
      const payNeeded = Math.min(account.currentBalance, paymentForTarget(account.currentBalance, account.creditLimit));
      const afterUtilisation = Math.max(0, (account.currentBalance - payNeeded) / account.creditLimit);
      return [makeDraft({
        id: `PAYDOWN-${account.id}`,
        type: "PAYDOWN",
        finding,
        accountId: account.id,
        params: {
          payNeeded,
          newUtilisation: Number((afterUtilisation * 100).toFixed(2)),
          currentUtilisation: Number(((account.currentBalance / account.creditLimit) * 100).toFixed(2)),
          targetUtilisationPct: 30,
        },
        scoreImpact: utilisationImpact((account.currentBalance / account.creditLimit) * 100, afterUtilisation * 100),
        effort: 2,
        urgency: account.currentBalance / account.creditLimit > 0.7 ? 3 : 2,
      })];
    });
  }

  const overallFinding = findings.find((finding) => finding.ruleId === "UTIL_OVERALL");
  if (!overallFinding) return [];
  const cards = activeCards(report)
    .filter((account) => (account.creditLimit ?? 0) > 0)
    .sort((left, right) => accountUtilisation(right)! - accountUtilisation(left)!);
  const totalBalance = cards.reduce((total, card) => total + card.currentBalance, 0);
  const totalLimit = cards.reduce((total, card) => total + (card.creditLimit ?? 0), 0);
  let remaining = Math.max(0, totalBalance - UTILISATION_TARGET * totalLimit) + 1;
  const split: string[] = [];
  for (const card of cards) {
    const amount = Math.min(card.currentBalance, Math.ceil(remaining));
    if (amount <= 0) continue;
    split.push(`${card.id}:${amount}`);
    remaining -= amount;
    if (remaining <= 0) break;
  }
  const payNeeded = split.reduce((sum, item) => sum + Number(item.split(":")[1]), 0);
  return [makeDraft({
    id: "PAYDOWN-OVERALL",
    type: "PAYDOWN",
    finding: overallFinding,
    params: { totalNeeded: payNeeded, split: split.join(","), targetUtilisationPct: 30 },
    scoreImpact: crossCardUtilisationImpact(report.accounts, payNeeded),
    effort: 3,
    urgency: 2,
  })];
}

export function generateActions(
  report: Report,
  monthlySurplus?: number,
  findingResponses: Record<string, Finding["userResponse"]> = {},
): ActionDraft[] {
  const findings = runRules(report).findings.map((finding) => ({
    ...finding,
    userResponse: findingResponses[finding.id] ?? finding.userResponse,
  }));
  const drafts: ActionDraft[] = [];
  const hasRecentLate = findings.some((finding) => finding.ruleId === "LATE_RECENT");

  for (const finding of findings) {
    switch (finding.ruleId) {
      case "OVERDUE_NOW":
        if (finding.accountId) drafts.push(makeDraft({
          id: `CLEAR_OVERDUE-${finding.accountId}`,
          type: "CLEAR_OVERDUE",
          finding,
          accountId: finding.accountId,
          params: { overdueAmount: Number(finding.evidence.overdueAmount) },
          scoreImpact: [20, 35],
          effort: 1,
          urgency: 3,
        }));
        break;
      case "LATE_RECENT": {
        const account = recentLateAccount(report);
        drafts.push(makeDraft({
          id: `AUTOPAY-${account?.id ?? "profile"}`,
          type: "AUTOPAY",
          finding,
          accountId: account?.id,
          params: { missedCount: Number(finding.evidence.missedCount ?? 1) },
          scoreImpact: [10, 20],
          effort: 1,
          urgency: 3,
        }));
        break;
      }
      case "UTIL_CARD":
      case "UTIL_OVERALL":
        break;
      case "AGE_SHORT": {
        const oldest = report.accounts.filter((account) => account.status === "ACTIVE").reduce<Account | undefined>((current, account) =>
          !current || Date.parse(account.openedOn) < Date.parse(current.openedOn) ? account : current, undefined);
        if (oldest) drafts.push(makeDraft({
          id: `KEEP_OPEN-${oldest.id}`,
          type: "KEEP_OPEN",
          finding,
          accountId: oldest.id,
          params: { ageYears: Number(finding.evidence.oldestAccountAgeYears ?? 0) },
          scoreImpact: [0, 5],
          effort: 1,
          urgency: 1,
        }));
        break;
      }
      case "ENQ_RECENT":
        drafts.push(makeDraft({
          id: "PAUSE_ENQUIRIES",
          type: "PAUSE_ENQUIRIES",
          finding,
          params: { enquiryCount: Number(finding.evidence.enquiryCount ?? 0), suggestedWaitMonths: 3 },
          scoreImpact: [5, 15],
          effort: 1,
          urgency: 3,
        }));
        break;
      case "FOIR_HIGH": {
        const score = report.score ?? 700;
        const rate = bandFor(score).ratePct;
        const months = report.profile.homeLoan?.tenureMonths ?? 240;
        for (const account of report.accounts.filter((item) => item.status === "ACTIVE" && item.type !== "CREDIT_CARD" && (item.emiAmount ?? 0) > 0)) {
          const emiAmount = account.emiAmount ?? 0;
          drafts.push(makeDraft({
            id: `CLEAR_EMI-${account.id}`,
            type: "CLEAR_EMI",
            finding,
            accountId: account.id,
            params: { emiAmount, eligibilityGain: Math.round(clearingGain(emiAmount, rate, months)) },
            scoreImpact: [0, 5],
            effort: 3,
            urgency: 2,
          }));
        }
        break;
      }
      case "ERR_CLOSED_BALANCE":
      case "ERR_BALANCE_OVER_LIMIT":
      case "ERR_DUPLICATE":
        if (finding.confidence === "possible" && finding.userResponse === "not_recognised" && finding.accountId) {
          drafts.push(makeDraft({
            id: `DISPUTE-${finding.id}`,
            type: "DISPUTE",
            finding,
            accountId: finding.accountId,
            params: { issue: finding.ruleId },
            scoreImpact: scoreImpactForFinding(finding),
            effort: 2,
            urgency: 2,
          }));
        }
        break;
      case "MIX_THIN":
        if (!findings.some((item) => item.ruleId === "ENQ_RECENT" && item.severity === "high")) {
          drafts.push(makeDraft({
            id: "DIVERSIFY_MIX",
            type: "DIVERSIFY_MIX",
            finding,
            params: { accountTypeCount: new Set(report.accounts.filter((account) => account.status === "ACTIVE").map((account) => account.type)).size },
            scoreImpact: [0, 5],
            effort: 3,
            urgency: 1,
          }));
        }
        break;
      default:
        break;
    }
  }

  drafts.push(...cardPaydowns(report, findings));

  if (!hasRecentLate && !findings.some((finding) => finding.ruleId === "OVERDUE_NOW")) {
    drafts.push(makeDraft({
      id: "AUTOPAY-MAINTAIN",
      type: "AUTOPAY",
      params: { missedCount: 0, maintenance: "true" },
      scoreImpact: [0, 0],
      effort: 1,
      urgency: 1,
    }));
  }

  const homeLoan = report.profile.homeLoan;
  if (
    homeLoan?.kind === "existing" &&
    homeLoan.currentRatePct !== undefined &&
    report.score !== null &&
    !findings.some((finding) => finding.ruleId === "OVERDUE_NOW" || (finding.ruleId === "LATE_RECENT" && finding.severity === "critical"))
  ) {
    const opportunity = repriceOpportunity({
      principal: homeLoan.amount,
      months: homeLoan.tenureMonths,
      currentRatePct: homeLoan.currentRatePct,
      score: report.score,
    });
    if (opportunity) drafts.push(makeDraft({
      id: "REPRICE_REQUEST",
      type: "REPRICE_REQUEST",
      params: {
        currentRatePct: homeLoan.currentRatePct,
        bandRatePct: opportunity.bandRatePct,
        gapPct: opportunity.gapPct,
      },
      scoreImpact: [0, 0],
      effort: 1,
      urgency: 2,
    }));
  }

  if (monthlySurplus !== undefined && (!Number.isFinite(monthlySurplus) || monthlySurplus <= 0)) {
    throw new RangeError("Monthly surplus must be a positive amount.");
  }
  return drafts.map((draft) => ({ ...draft, updatedAt: report.createdAt }));
}
