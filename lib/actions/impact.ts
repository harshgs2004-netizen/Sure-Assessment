import type { Account, Finding } from "../schema";

export function utilisationImpact(beforePct: number, afterPct: number): [number, number] {
  const before = beforePct / 100;
  const after = afterPct / 100;
  if (before > 0.7 && after < 0.3) return [25, 45];
  if (before > 0.5 && after < 0.3) return [15, 30];
  if (before > 0.3 && after < 0.3) return [5, 15];
  return [0, 5];
}

export function scoreImpactForFinding(finding: Finding): [number, number] {
  switch (finding.ruleId) {
    case "OVERDUE_NOW": return [20, 35];
    case "LATE_RECENT": return [10, 20];
    case "LATE_OLDER": return [3, 8];
    case "ENQ_RECENT": return [5, 15];
    case "AGE_SHORT": return [5, 15];
    case "NEG_STATUS": return [10, 20];
    case "ERR_CLOSED_BALANCE":
    case "ERR_BALANCE_OVER_LIMIT":
    case "ERR_DUPLICATE": return [5, 15];
    default: return [0, 5];
  }
}

export function accountUtilisation(account: Account): number | null {
  const limit = account.creditLimit;
  if (account.type !== "CREDIT_CARD" || limit === undefined || limit <= 0) return null;
  return (account.currentBalance / limit) * 100;
}

export function crossCardUtilisationImpact(accounts: Account[], paidAmount: number): [number, number] {
  const cards = accounts.filter((account) => account.status === "ACTIVE" && account.type === "CREDIT_CARD");
  const limit = cards.reduce((total, account) => total + (account.creditLimit ?? 0), 0);
  if (limit <= 0) return [0, 5];
  const beforeBalance = cards.reduce((total, account) => total + account.currentBalance, 0);
  const beforePct = (beforeBalance / limit) * 100;
  const afterPct = (Math.max(0, beforeBalance - paidAmount) / limit) * 100;
  return utilisationImpact(beforePct, afterPct);
}
