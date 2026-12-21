import type { Account, Finding } from "../schema";
import { RULE_THRESHOLDS } from "../actions/config";

function severityForUtilisation(percent: number): Finding["severity"] | null {
  if (percent > RULE_THRESHOLDS.utilisation.critical) return "critical";
  if (percent > RULE_THRESHOLDS.utilisation.high) return "high";
  if (percent > RULE_THRESHOLDS.utilisation.medium) return "medium";
  return null;
}

export function utilisationFindings(accounts: Account[]): Finding[] {
  const cards = accounts.filter(
    (account) => account.status === "ACTIVE" && account.type === "CREDIT_CARD" && (account.creditLimit ?? 0) > 0,
  );
  if (cards.length === 0) return [];

  const totalBalance = cards.reduce((total, card) => total + card.currentBalance, 0);
  const totalLimit = cards.reduce((total, card) => total + (card.creditLimit ?? 0), 0);
  const overallPct = (totalBalance / totalLimit) * 100;
  const findings: Finding[] = [];
  const overallSeverity = severityForUtilisation(overallPct);

  if (overallSeverity) {
    findings.push({
      id: "UTIL_OVERALL",
      ruleId: "UTIL_OVERALL",
      severity: overallSeverity,
      factor: "UTILISATION",
      title: "Your cards are using a large share of their combined limits",
      evidence: { balance: totalBalance, limit: totalLimit, utilisationPct: Number(overallPct.toFixed(1)) },
      confidence: "certain",
    });
  }

  for (const card of cards) {
    const utilisationPct = (card.currentBalance / (card.creditLimit ?? 1)) * 100;
    const severity = severityForUtilisation(utilisationPct);
    if (!severity) continue;
    findings.push({
      id: `UTIL_CARD-${card.id}`,
      ruleId: "UTIL_CARD",
      severity,
      factor: "UTILISATION",
      accountId: card.id,
      title: `${card.lender} card is using ${utilisationPct.toFixed(1)}% of its limit`,
      evidence: {
        balance: card.currentBalance,
        limit: card.creditLimit ?? 0,
        utilisationPct: Number(utilisationPct.toFixed(1)),
      },
      confidence: "certain",
    });
  }
  return findings;
}

export function overallUtilisationPct(accounts: Account[]): number | null {
  const cards = accounts.filter(
    (account) => account.status === "ACTIVE" && account.type === "CREDIT_CARD" && (account.creditLimit ?? 0) > 0,
  );
  const limit = cards.reduce((total, card) => total + (card.creditLimit ?? 0), 0);
  if (limit === 0) return null;
  return (cards.reduce((total, card) => total + card.currentBalance, 0) / limit) * 100;
}
