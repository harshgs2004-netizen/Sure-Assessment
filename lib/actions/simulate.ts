import { bandFor, rateImpactRange, type RateBand, type RateImpact } from "../finance/rateBands";
import type { Account, Report } from "../schema";
import { accountUtilisation, utilisationImpact } from "./impact";

type BandOutcome = {
  before: RateBand;
  afterMin: RateBand;
  afterMax: RateBand;
};

export type PaymentSimulation = {
  newBalance: number;
  newUtilisationCard: number | null;
  newUtilisationOverall: number | null;
  scoreImpact: [number, number];
  band: BandOutcome | null;
  rate?: { min: RateImpact; max: RateImpact };
};

function utilisationFor(cards: Account[], balance: number): number | null {
  const totalLimit = cards.reduce((sum, card) => sum + (card.creditLimit ?? 0), 0);
  return totalLimit > 0 ? (balance / totalLimit) * 100 : null;
}

export function simulatePayment(report: Report, accountId: string, amount: number): PaymentSimulation {
  const account = report.accounts.find((item) => item.id === accountId);
  if (!account || account.status !== "ACTIVE" || account.type !== "CREDIT_CARD") {
    throw new RangeError("Choose a credit card account from this report.");
  }
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError("Payment must be a finite non-negative amount.");

  const payment = Math.min(amount, account.currentBalance);
  const newBalance = account.currentBalance - payment;
  const newUtilisationCard = account.creditLimit && account.creditLimit > 0
    ? (newBalance / account.creditLimit) * 100
    : null;
  const cards = report.accounts.filter((item) => item.status === "ACTIVE" && item.type === "CREDIT_CARD");
  const oldTotalBalance = cards.reduce((sum, card) => sum + card.currentBalance, 0);
  const newTotalBalance = oldTotalBalance - payment;
  const newUtilisationOverall = utilisationFor(cards, newTotalBalance);
  const oldUtilisationCard = accountUtilisation(account);
  const scoreImpact: [number, number] = oldUtilisationCard === null || newUtilisationCard === null
    ? [0, 5]
    : utilisationImpact(oldUtilisationCard, newUtilisationCard);

  let band: BandOutcome | null = null;
  let rate: PaymentSimulation["rate"];
  if (report.score !== null) {
    band = {
      before: bandFor(report.score),
      afterMin: bandFor(Math.min(900, report.score + scoreImpact[0])),
      afterMax: bandFor(Math.min(900, report.score + scoreImpact[1])),
    };
    if (report.profile.homeLoan) {
      rate = rateImpactRange({
        principal: report.profile.homeLoan.amount,
        months: report.profile.homeLoan.tenureMonths,
        score: report.score,
        scoreImpact,
      });
    }
  }

  return { newBalance, newUtilisationCard, newUtilisationOverall, scoreImpact, band, rate };
}
