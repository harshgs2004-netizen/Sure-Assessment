import { aggregateObligations, computeFoir } from "../finance/foir";
import type { Account, Finding, Profile } from "../schema";
import { RULE_THRESHOLDS } from "../actions/config";

export function foirFindings(accounts: Account[], profile: Profile): Finding[] {
  const income = profile.monthlyNetIncome;
  if (income === undefined || income <= 0) return [];
  const obligations = aggregateObligations(accounts);
  const foir = computeFoir(obligations.total, income);
  const capPct = profile.foirCapPct ?? RULE_THRESHOLDS.foir.capPct;
  if (foir <= RULE_THRESHOLDS.foir.comfortablePct / 100) return [];

  return [{
    id: "FOIR_HIGH",
    ruleId: "FOIR_HIGH",
    severity: foir > capPct / 100 ? "high" : "medium",
    factor: "FOIR",
    title: foir > capPct / 100 ? "Monthly obligations are above the planning cap" : "Monthly obligations leave limited room",
    evidence: {
      foirPct: Number((foir * 100).toFixed(1)),
      obligations: Number(obligations.total.toFixed(2)),
      netIncome: income,
      capPct,
    },
    confidence: "certain",
  }];
}
