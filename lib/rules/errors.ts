import type { Account, Finding } from "../schema";
import { RULE_THRESHOLDS } from "../actions/config";

export function errorFindings(accounts: Account[]): Finding[] {
  const findings: Finding[] = [];

  for (const account of accounts) {
    if (account.status === "CLOSED" && account.currentBalance > 0) {
      findings.push({
        id: `ERR_CLOSED_BALANCE-${account.id}`,
        ruleId: "ERR_CLOSED_BALANCE",
        severity: "medium",
        factor: "ERROR",
        accountId: account.id,
        title: `${account.lender} shows a balance on a closed account`,
        evidence: { balance: account.currentBalance, status: account.status },
        confidence: "possible",
      });
    }

    if (
      account.type === "CREDIT_CARD" &&
      (account.creditLimit ?? 0) > 0 &&
      account.currentBalance > (account.creditLimit ?? 0) * (1 + RULE_THRESHOLDS.balanceOverLimitPct / 100)
    ) {
      findings.push({
        id: `ERR_BALANCE_OVER_LIMIT-${account.id}`,
        ruleId: "ERR_BALANCE_OVER_LIMIT",
        severity: "low",
        factor: "ERROR",
        accountId: account.id,
        title: `${account.lender} reports a card balance well above its limit`,
        evidence: { balance: account.currentBalance, limit: account.creditLimit ?? 0 },
        confidence: "possible",
      });
    }
  }

  const duplicatePairs = new Set<string>();
  for (let leftIndex = 0; leftIndex < accounts.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < accounts.length; rightIndex += 1) {
      const left = accounts[leftIndex];
      const right = accounts[rightIndex];
      const sameLender = left.lender.trim().toLowerCase() === right.lender.trim().toLowerCase();
      const sameOpeningDate = left.openedOn === right.openedOn;
      const sameLimitAndMonth =
        left.creditLimit !== undefined &&
        left.creditLimit === right.creditLimit &&
        left.openedOn.slice(0, 7) === right.openedOn.slice(0, 7);
      if (!sameLender || (!sameOpeningDate && !sameLimitAndMonth)) continue;
      const pairKey = [left.id, right.id].sort().join(":");
      if (duplicatePairs.has(pairKey)) continue;
      duplicatePairs.add(pairKey);
      findings.push({
        id: `ERR_DUPLICATE-${pairKey}`,
        ruleId: "ERR_DUPLICATE",
        severity: "medium",
        factor: "ERROR",
        accountId: left.id,
        title: `Two ${left.lender} entries may refer to the same account`,
        evidence: { accountId: left.id, possibleDuplicateAccountId: right.id, openedOn: left.openedOn },
        confidence: "possible",
      });
    }
  }
  return findings;
}
