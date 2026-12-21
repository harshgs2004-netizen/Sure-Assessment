import type { Account, Finding } from "../schema";
import { RULE_THRESHOLDS } from "../actions/config";

function monthIndex(value: string): number {
  const [year, month] = value.split("-").map(Number);
  return year * 12 + month - 1;
}

function windowHistory(accounts: Account[], reportDate: string, minAgeMonths: number, maxAgeMonths: number) {
  const reportMonth = monthIndex(reportDate.slice(0, 7));
  return accounts.flatMap((account) =>
    account.paymentHistory.flatMap((payment) => {
      const age = reportMonth - monthIndex(payment.month);
      return age >= minAgeMonths && age <= maxAgeMonths && payment.dpd > 0
        ? [{ account, payment, age }]
        : [];
    }),
  );
}

function lateSeverity(maxDpd: number): Finding["severity"] {
  if (maxDpd >= 90) return "critical";
  if (maxDpd >= 60) return "high";
  if (maxDpd >= 30) return "medium";
  return "low";
}

export function paymentFindings(accounts: Account[], reportDate: string): Finding[] {
  const recent = windowHistory(accounts, reportDate, 1, RULE_THRESHOLDS.recentDpdMonths);
  const older = windowHistory(accounts, reportDate, RULE_THRESHOLDS.recentDpdMonths + 1, RULE_THRESHOLDS.olderDpdMonths);
  const findings: Finding[] = [];

  if (recent.length > 0) {
    const maxDpd = Math.max(...recent.map(({ payment }) => payment.dpd));
    findings.push({
      id: "LATE_RECENT",
      ruleId: "LATE_RECENT",
      severity: lateSeverity(maxDpd),
      factor: "PAYMENT_HISTORY",
      title: "A payment was reported late in the past 12 months",
      evidence: {
        missedCount: recent.length,
        maxDpd,
        months: recent.map(({ payment }) => payment.month).join(", "),
      },
      confidence: "certain",
    });
  }

  if (older.length > 0) {
    const maxDpd = Math.max(...older.map(({ payment }) => payment.dpd));
    findings.push({
      id: "LATE_OLDER",
      ruleId: "LATE_OLDER",
      severity: maxDpd >= 60 ? "medium" : "low",
      factor: "PAYMENT_HISTORY",
      title: "A late payment appears in the older report history",
      evidence: { missedCount: older.length, maxDpd, months: older.map(({ payment }) => payment.month).join(", ") },
      confidence: "certain",
    });
  }

  for (const account of accounts.filter((item) => item.overdueAmount > 0)) {
    findings.push({
      id: `OVERDUE_NOW-${account.id}`,
      ruleId: "OVERDUE_NOW",
      severity: "critical",
      factor: "PAYMENT_HISTORY",
      accountId: account.id,
      title: `${account.lender} reports an overdue amount`,
      evidence: { overdueAmount: account.overdueAmount, accountStatus: account.status },
      confidence: "certain",
    });
  }
  return findings;
}

export function hasRecentLatePayment(accounts: Account[], reportDate: string): boolean {
  return windowHistory(accounts, reportDate, 1, RULE_THRESHOLDS.recentDpdMonths).length > 0;
}

export function hasOlderLatePayment(accounts: Account[], reportDate: string): boolean {
  return windowHistory(accounts, reportDate, RULE_THRESHOLDS.recentDpdMonths + 1, RULE_THRESHOLDS.olderDpdMonths).length > 0;
}
