import type { Finding } from "../schema";

export type FactorName = "PAYMENT_HISTORY" | "UTILISATION" | "CREDIT_AGE" | "MIX" | "ENQUIRIES";
export type FactorStatus = "good" | "needs_work" | "hurting";

export type FactorAssessment = {
  factor: FactorName;
  status: FactorStatus;
  summary: string;
};

export type RuleResult = { findings: Finding[]; factors: FactorAssessment[] };

export const SEVERITY_ORDER: Record<Finding["severity"], number> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};
