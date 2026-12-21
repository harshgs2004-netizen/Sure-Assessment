import type { Account, Finding } from "../schema";
import { RULE_THRESHOLDS } from "../actions/config";

export function oldestAccountAgeYears(accounts: Account[], reportDate: string): number | null {
  if (accounts.length === 0) return null;
  const oldestOpened = Math.min(...accounts.map((account) => Date.parse(account.openedOn)));
  const age = (Date.parse(reportDate) - oldestOpened) / (365.25 * 24 * 60 * 60 * 1000);
  return Math.max(0, age);
}

export function ageFindings(accounts: Account[], reportDate: string): Finding[] {
  const ageYears = oldestAccountAgeYears(accounts, reportDate);
  if (ageYears === null || ageYears >= RULE_THRESHOLDS.creditAge.mediumYears) return [];
  const severity = ageYears < RULE_THRESHOLDS.creditAge.highYears ? "high" : "medium";
  return [{
    id: "AGE_SHORT",
    ruleId: "AGE_SHORT",
    severity,
    factor: "CREDIT_AGE",
    title: "Your oldest reported account is still fairly new",
    evidence: { oldestAccountAgeYears: Number(ageYears.toFixed(1)), thresholdYears: RULE_THRESHOLDS.creditAge.mediumYears },
    confidence: "certain",
  }];
}
