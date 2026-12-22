import type { Account, Finding } from "../schema";

export function utilisationImpact(beforePct: number, afterPct: number): [number, number] {
  // Estimate impact by the utilisation bands crossed, rather than treating
  // 30% as the only meaningful threshold. The ranges are deliberately broad
  // and remain estimates, not bureau score calculations.
  const bands = [90, 70, 50, 30, 10, 0];
  const impactByBand: [number, number][] = [[7, 13], [6, 13], [6, 13], [5, 12], [3, 8], [0, 0]];
  const beforeBand = bands.findIndex((threshold) => beforePct >= threshold);
  const afterBand = bands.findIndex((threshold) => afterPct >= threshold);
  if (afterPct >= beforePct || beforeBand < 0 || afterBand < 0) return [0, 5];
  const first = beforeBand;
  const last = afterBand;
  let low = 0;
  let high = 0;
  for (let index = first; index < last; index += 1) {
    low += impactByBand[index][0];
    high += impactByBand[index][1];
  }
  return [low, high];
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
