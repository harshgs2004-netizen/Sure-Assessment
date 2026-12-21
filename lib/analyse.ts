import { createHash } from "node:crypto";
import { aggregateObligations, computeFoir, eligibleLoan, statusForFoir } from "./finance/foir";
import { bandFor, nextBand, repriceOpportunity, totalInterest, emi } from "./finance";
import { rankActions } from "./actions/rank";
import { runRules } from "./rules";
import type { Finding, Report } from "./schema";

export type FinanceSummary = {
  foir: number | null;
  foirStatus: ReturnType<typeof statusForFoir>;
  obligations: ReturnType<typeof aggregateObligations> | null;
  capacity: number | null;
  eligibleLoan: number | null;
  scoreValue: null | {
    currentBand: ReturnType<typeof bandFor>;
    nextBand: ReturnType<typeof bandFor> | null;
    current: null | { emi: number; totalInterest: number };
    next: null | { emi: number; totalInterest: number; emiDiff: number; interestDiff: number };
  };
  reprice: ReturnType<typeof repriceOpportunity>;
};

export type ReportAnalysis = {
  report: Report;
  factors: ReturnType<typeof runRules>["factors"];
  findings: Finding[];
  finance: FinanceSummary;
  actions: ReturnType<typeof rankActions>;
  findingsHash: string;
};

export function analyseReport(
  report: Report,
  monthlySurplus?: number,
  findingResponses: Record<string, Finding["userResponse"]> = {},
): ReportAnalysis {
  const rules = runRules(report);
  const findings = rules.findings.map((finding) => ({
    ...finding,
    userResponse: findingResponses[finding.id] ?? finding.userResponse,
  }));
  const income = report.profile.monthlyNetIncome;
  const obligations = income === undefined ? null : aggregateObligations(report.accounts, undefined, report.profile.additionalMonthlyEmis ?? 0);
  const calculatedFoir = income === undefined || !obligations ? null : computeFoir(obligations.total, income);
  const foir = calculatedFoir !== null && Number.isFinite(calculatedFoir) ? calculatedFoir : null;
  const capPct = report.profile.foirCapPct ?? 50;
  const capacity = income === undefined || !obligations ? null : Math.max(0, (capPct / 100) * income - obligations.total);
  const score = report.score;
  const loan = report.profile.homeLoan;
  let scoreValue: FinanceSummary["scoreValue"] = null;
  let reprice: FinanceSummary["reprice"] = null;

  if (score !== null) {
    const currentBand = bandFor(score);
    const nextRateBand = nextBand(score);
    const current = loan
      ? {
          emi: emi(loan.amount, currentBand.ratePct, loan.tenureMonths),
          totalInterest: totalInterest(loan.amount, currentBand.ratePct, loan.tenureMonths),
        }
      : null;
    const next = loan && nextRateBand
      ? {
          emi: emi(loan.amount, nextRateBand.ratePct, loan.tenureMonths),
          totalInterest: totalInterest(loan.amount, nextRateBand.ratePct, loan.tenureMonths),
          emiDiff: emi(loan.amount, currentBand.ratePct, loan.tenureMonths) - emi(loan.amount, nextRateBand.ratePct, loan.tenureMonths),
          interestDiff:
            totalInterest(loan.amount, currentBand.ratePct, loan.tenureMonths) -
            totalInterest(loan.amount, nextRateBand.ratePct, loan.tenureMonths),
        }
      : null;
    scoreValue = { currentBand, nextBand: nextRateBand, current, next };

    if (loan?.kind === "existing" && loan.currentRatePct !== undefined) {
      reprice = repriceOpportunity({
        principal: loan.amount,
        months: loan.tenureMonths,
        currentRatePct: loan.currentRatePct,
        score,
      });
    }
  }

  const finance: FinanceSummary = {
    foir,
    foirStatus: foir === null ? null : statusForFoir(foir, capPct),
    obligations,
    capacity: Number.isFinite(capacity) ? capacity : null,
    eligibleLoan:
      capacity !== null && score !== null && loan
        ? eligibleLoan(capacity, bandFor(score).ratePct, loan.tenureMonths)
        : null,
    scoreValue,
    reprice,
  };
  const actions = rankActions(report, monthlySurplus ?? report.profile.monthlySurplus, findingResponses);
  const findingsHash = createHash("sha256").update(JSON.stringify(findings)).digest("hex");
  return { report, factors: rules.factors, findings, finance, actions, findingsHash };
}
