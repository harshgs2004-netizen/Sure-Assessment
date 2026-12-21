import { RULE_THRESHOLDS } from "../actions/config";
import type { Account, Finding, Profile, Report } from "../schema";
import { ageFindings, oldestAccountAgeYears } from "./age";
import { enquiryFindings, recentEnquiryCount } from "./enquiries";
import { errorFindings } from "./errors";
import { foirFindings } from "./foirRule";
import { hasNegativeStatus, mixFactorStatus, statusFindings } from "./status";
import { hasOlderLatePayment, hasRecentLatePayment, paymentFindings } from "./payments";
import { overallUtilisationPct, utilisationFindings } from "./utilisation";
import type { FactorAssessment, FactorStatus, RuleResult } from "./types";
import { SEVERITY_ORDER } from "./types";

function findingImpact(finding: Finding): number {
  const evidence = finding.evidence;
  for (const key of ["overdueAmount", "utilisationPct", "maxDpd", "enquiryCount", "balance", "oldestAccountAgeYears"]) {
    const value = evidence[key];
    if (typeof value === "number") return value;
  }
  return 0;
}

function sortedFindings(findings: Finding[]): Finding[] {
  return [...findings].sort(
    (left, right) =>
      SEVERITY_ORDER[right.severity] - SEVERITY_ORDER[left.severity] ||
      findingImpact(right) - findingImpact(left) ||
      left.id.localeCompare(right.id),
  );
}

function paymentFactor(accounts: Account[], reportDate: string): FactorAssessment {
  if (!accounts.some((account) => account.paymentHistory.length > 0)) {
    return { factor: "PAYMENT_HISTORY", status: "needs_work", summary: "Monthly payment history was not readable in this report. Review the original report before relying on this factor." };
  }
  const recentLate = hasRecentLatePayment(accounts, reportDate);
  const olderLate = hasOlderLatePayment(accounts, reportDate);
  if (recentLate || hasNegativeStatus(accounts)) {
    return { factor: "PAYMENT_HISTORY", status: "hurting", summary: "A recent late payment or negative account status appears in this report." };
  }
  if (olderLate) {
    return { factor: "PAYMENT_HISTORY", status: "needs_work", summary: "The past year looks clear, with an older late payment still reported." };
  }
  return { factor: "PAYMENT_HISTORY", status: "good", summary: "No late payments appear in the available two-year history." };
}

function utilisationFactor(accounts: Account[]): FactorAssessment {
  const percent = overallUtilisationPct(accounts);
  if (percent === null) {
    return { factor: "UTILISATION", status: "good", summary: "No active card limit is available to measure." };
  }
  const status: FactorStatus =
    percent > RULE_THRESHOLDS.utilisation.high
      ? "hurting"
      : percent > RULE_THRESHOLDS.utilisation.medium
        ? "needs_work"
        : "good";
  return {
    factor: "UTILISATION",
    status,
    summary: `Active cards use ${percent.toFixed(1)}% of their combined limits.`,
  };
}

function ageFactor(accounts: Account[], reportDate: string): FactorAssessment {
  const ageYears = oldestAccountAgeYears(accounts, reportDate);
  if (ageYears === null) {
    return { factor: "CREDIT_AGE", status: "hurting", summary: "No account history is available to measure." };
  }
  const status: FactorStatus =
    ageYears < RULE_THRESHOLDS.creditAge.mediumYears
      ? "hurting"
      : ageYears < RULE_THRESHOLDS.creditAge.goodYears
        ? "needs_work"
        : "good";
  return {
    factor: "CREDIT_AGE",
    status,
    summary: `Your oldest account is about ${ageYears.toFixed(1)} years old.`,
  };
}

function enquiryFactor(count: number): FactorAssessment {
  const status: FactorStatus =
    count >= RULE_THRESHOLDS.enquiries.high
      ? "hurting"
      : count >= RULE_THRESHOLDS.enquiries.medium
        ? "needs_work"
        : "good";
  return {
    factor: "ENQUIRIES",
    status,
    summary: `${count} credit checks appear in the past six months.`,
  };
}

function factorsFor(report: Report): FactorAssessment[] {
  const recentCount = recentEnquiryCount(report.enquiries, report.reportDate);
  const mixStatus = mixFactorStatus(report.accounts);
  return [
    paymentFactor(report.accounts, report.reportDate),
    utilisationFactor(report.accounts),
    ageFactor(report.accounts, report.reportDate),
    {
      factor: "MIX",
      status: mixStatus,
      summary:
        mixStatus === "good"
          ? "Your active accounts include both secured and unsecured credit."
          : mixStatus === "hurting"
            ? "There is little active account history to compare yet."
            : "Your active accounts currently show one secured or unsecured side of credit.",
    },
    enquiryFactor(recentCount),
  ];
}

export function runRules(report: Report, profile: Profile = report.profile): RuleResult {
  const findings = [
    ...utilisationFindings(report.accounts),
    ...paymentFindings(report.accounts, report.reportDate),
    ...enquiryFindings(report.enquiries, report.reportDate),
    ...ageFindings(report.accounts, report.reportDate),
    ...statusFindings(report.accounts),
    ...errorFindings(report.accounts),
    ...foirFindings(report.accounts, profile),
  ];
  return { findings: sortedFindings(findings), factors: factorsFor(report) };
}

export {
  ageFindings,
  enquiryFindings,
  errorFindings,
  foirFindings,
  hasNegativeStatus,
  mixFactorStatus,
  paymentFindings,
  statusFindings,
  utilisationFindings,
};
