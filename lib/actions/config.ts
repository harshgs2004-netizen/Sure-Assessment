export const RULE_THRESHOLDS = {
  utilisation: { medium: 30, high: 50, critical: 70 },
  recentDpdMonths: 12,
  olderDpdMonths: 24,
  enquiries: { medium: 3, high: 5, lookbackMonths: 6 },
  creditAge: { highYears: 1, mediumYears: 3, goodYears: 5 },
  foir: { comfortablePct: 40, capPct: 50 },
  balanceOverLimitPct: 5,
} as const;

export const RANKING_WEIGHTS = {
  urgency: 3,
  scoreImpactDivisor: 10,
  bandUnlockBonus: 1,
} as const;

export const CARD_MIN_DUE_PCT = 5;
export const LOAN_EMI_ESTIMATE_PCT = 2;
