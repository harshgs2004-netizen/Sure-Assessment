import { emi, totalInterest } from "./emi";

export const RATE_BANDS = [
  { min: 800, max: 900, ratePct: 7.65, label: "800 and above" },
  { min: 750, max: 799, ratePct: 7.85, label: "750 to 799" },
  { min: 700, max: 749, ratePct: 8.25, label: "700 to 749" },
  { min: 650, max: 699, ratePct: 8.75, label: "650 to 699" },
  { min: 300, max: 649, ratePct: 9.75, label: "Below 650", declineRisk: true },
] as const;

export type RateBand = (typeof RATE_BANDS)[number];
export const REPRICE_MIN_GAP_PCT = 0.25;

export function bandFor(score: number): RateBand {
  if (!Number.isFinite(score) || score < 300 || score > 900) {
    throw new RangeError("Score must be between 300 and 900.");
  }
  const band = RATE_BANDS.find(({ min, max }) => score >= min && score <= max);
  if (!band) throw new RangeError("No illustrative rate band exists for this score.");
  return band;
}

export function nextBand(score: number): RateBand | null {
  const current = bandFor(score);
  return RATE_BANDS.find((band) => band.min === current.max + 1) ?? null;
}

export type RateImpact = {
  bandFrom: RateBand;
  bandTo: RateBand;
  emiFrom: number;
  emiTo: number;
  emiDiff: number;
  interestDiff: number;
};

export function rateImpact(args: {
  principal: number;
  months: number;
  scoreFrom: number;
  scoreTo: number;
}): RateImpact {
  const bandFrom = bandFor(args.scoreFrom);
  const bandTo = bandFor(args.scoreTo);
  const emiFrom = emi(args.principal, bandFrom.ratePct, args.months);
  const emiTo = emi(args.principal, bandTo.ratePct, args.months);
  return {
    bandFrom,
    bandTo,
    emiFrom,
    emiTo,
    emiDiff: emiFrom - emiTo,
    interestDiff:
      totalInterest(args.principal, bandFrom.ratePct, args.months) -
      totalInterest(args.principal, bandTo.ratePct, args.months),
  };
}

export function rateImpactRange(args: {
  principal: number;
  months: number;
  score: number;
  scoreImpact: [number, number];
}): { min: RateImpact; max: RateImpact } {
  if (args.scoreImpact[0] > args.scoreImpact[1]) {
    throw new RangeError("Score impact lower bound cannot exceed its upper bound.");
  }
  return {
    min: rateImpact({
      principal: args.principal,
      months: args.months,
      scoreFrom: args.score,
      scoreTo: Math.min(900, args.score + args.scoreImpact[0]),
    }),
    max: rateImpact({
      principal: args.principal,
      months: args.months,
      scoreFrom: args.score,
      scoreTo: Math.min(900, args.score + args.scoreImpact[1]),
    }),
  };
}

export function repriceOpportunity(args: {
  principal: number;
  months: number;
  currentRatePct: number;
  score: number;
}): null | { bandRatePct: number; gapPct: number; emiDiff: number; interestDiff: number } {
  const bandRatePct = bandFor(args.score).ratePct;
  const gapPct = args.currentRatePct - bandRatePct;
  if (gapPct < REPRICE_MIN_GAP_PCT) return null;
  return {
    bandRatePct,
    gapPct,
    emiDiff: emi(args.principal, args.currentRatePct, args.months) - emi(args.principal, bandRatePct, args.months),
    interestDiff:
      totalInterest(args.principal, args.currentRatePct, args.months) -
      totalInterest(args.principal, bandRatePct, args.months),
  };
}
