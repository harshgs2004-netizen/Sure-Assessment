import type { Account } from "../schema";
import { principalFromEmi } from "./emi";
import { CARD_MIN_DUE_PCT, LOAN_EMI_ESTIMATE_PCT } from "../actions/config";

export { CARD_MIN_DUE_PCT, LOAN_EMI_ESTIMATE_PCT };

export type ObligationBreakdown = {
  loanEmis: number;
  estimatedLoanEmis: number;
  cardMinimumDues: number;
  additionalMonthlyEmis: number;
  total: number;
};

export function computeFoir(obligations: number, netIncome: number): number {
  return netIncome > 0 ? obligations / netIncome : Number.NaN;
}

export function emiCapacity(netIncome: number, obligations: number, capPct = 50): number {
  if (netIncome < 0 || obligations < 0 || capPct < 0) {
    throw new RangeError("Income, obligations, and cap must be non-negative.");
  }
  return Math.max(0, (capPct / 100) * netIncome - obligations);
}

export function eligibleLoan(capacity: number, ratePct: number, months: number): number {
  return principalFromEmi(capacity, ratePct, months);
}

export function clearingGain(emiCleared: number, ratePct: number, months: number): number {
  return principalFromEmi(emiCleared, ratePct, months);
}

/** Adds known active loan EMIs and estimated minimum dues for active cards. */
export function aggregateObligations(
  accounts: Account[],
  cardMinDuePct = CARD_MIN_DUE_PCT,
  additionalMonthlyEmis = 0,
): ObligationBreakdown {
  if (cardMinDuePct < 0) throw new RangeError("Card minimum due percentage must be non-negative.");
  if (!Number.isFinite(additionalMonthlyEmis) || additionalMonthlyEmis < 0) throw new RangeError("Additional monthly EMIs must be non-negative.");

  let loanEmis = 0;
  let estimatedLoanEmis = 0;
  let cardMinimumDues = 0;

  for (const account of accounts) {
    if (account.status !== "ACTIVE") continue;

    if (account.type === "CREDIT_CARD") {
      cardMinimumDues += (account.currentBalance * cardMinDuePct) / 100;
    } else if (account.emiAmount !== undefined) {
      loanEmis += account.emiAmount;
    } else {
      estimatedLoanEmis += (account.currentBalance * LOAN_EMI_ESTIMATE_PCT) / 100;
    }
  }

  return {
    loanEmis,
    estimatedLoanEmis,
    cardMinimumDues,
    additionalMonthlyEmis,
    total: loanEmis + estimatedLoanEmis + cardMinimumDues + additionalMonthlyEmis,
  };
}

export type FoirStatus = "comfortable" | "tight" | "over_cap";

export function statusForFoir(foir: number, capPct = 50): FoirStatus | null {
  if (!Number.isFinite(foir)) return null;
  if (foir <= 0.4) return "comfortable";
  if (foir <= capPct / 100) return "tight";
  return "over_cap";
}
