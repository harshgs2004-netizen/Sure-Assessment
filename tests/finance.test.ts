import { describe, expect, it } from "vitest";
import { loadPersonas } from "../lib/personas";
import {
  aggregateObligations,
  bandFor,
  clearingGain,
  computeFoir,
  emi,
  emiCapacity,
  eligibleLoan,
  nextBand,
  principalFromEmi,
  rateImpact,
  rateImpactRange,
  repriceOpportunity,
  statusForFoir,
  totalInterest,
} from "../lib/finance";

const closeToPercent = (actual: number, expected: number, pct: number) => {
  expect(Math.abs(actual - expected) / expected).toBeLessThanOrEqual(pct / 100);
};

describe("EMI and eligibility calculations", () => {
  it.each([
    [8.5, 43391],
    [8.0, 41822],
    [9.5, 46607],
  ])("matches the ₹50 lakh, 20 year EMI vector at %s%%", (rate, expected) => {
    closeToPercent(emi(5_000_000, rate, 240), expected, 0.5);
  });

  it("handles a zero rate and a one month tenure", () => {
    expect(emi(120000, 0, 12)).toBe(10000);
    expect(emi(120000, 0, 1)).toBe(120000);
    expect(principalFromEmi(10000, 0, 12)).toBe(120000);
    expect(totalInterest(120000, 0, 12)).toBe(0);
  });

  it("round trips principal and EMI at a fixed rate", () => {
    const monthlyPayment = emi(5_000_000, 8.5, 240);
    closeToPercent(principalFromEmi(monthlyPayment, 8.5, 240), 5_000_000, 0.001);
    expect(totalInterest(5_000_000, 9.5, 240) - totalInterest(5_000_000, 8.5, 240)).toBeGreaterThan(700_000);
  });

  it("matches the FOIR eligible loan and clearing gain vectors", () => {
    closeToPercent(eligibleLoan(35000, 8.5, 240), 4_030_000, 1);
    closeToPercent(eligibleLoan(50000, 8.5, 240), 5_760_000, 1);
    const gain = clearingGain(10000, 8.5, 240);
    expect(gain).toBeGreaterThan(1_100_000);
    expect(gain).toBeLessThan(1_200_000);
  });

  it("handles zero income as undefined FOIR and caps negative capacity at zero", () => {
    expect(Number.isNaN(computeFoir(12000, 0))).toBe(true);
    expect(emiCapacity(20000, 15000, 50)).toBe(0);
    expect(statusForFoir(Number.NaN)).toBeNull();
  });

  it("maps FOIR into the configured status ranges", () => {
    expect(statusForFoir(0.4)).toBe("comfortable");
    expect(statusForFoir(0.41)).toBe("tight");
    expect(statusForFoir(0.51)).toBe("over_cap");
  });
});

describe("obligation aggregation", () => {
  it("uses loan EMIs, estimates missing EMIs, and adds card minimum dues", () => {
    const rohan = loadPersonas().rohan;
    const result = aggregateObligations(rohan.accounts);
    expect(result.loanEmis).toBe(30000);
    expect(result.cardMinimumDues).toBe(9000);
    expect(result.estimatedLoanEmis).toBe(0);
    expect(result.total).toBe(39000);
  });

  it("estimates 2% of an active loan balance when its EMI is missing", () => {
    const account = loadPersonas().rohan.accounts.find((item) => item.id === "rohan-auto-loan")!;
    const result = aggregateObligations([{ ...account, emiAmount: undefined, currentBalance: 100000 }]);
    expect(result.estimatedLoanEmis).toBe(2000);
    expect(result.total).toBe(2000);
  });

  it("includes additional EMIs entered after an upload", () => {
    const rohan = loadPersonas().rohan;
    const result = aggregateObligations(rohan.accounts, undefined, 12500);
    expect(result.additionalMonthlyEmis).toBe(12500);
    expect(result.total).toBe(51500);
  });
});

describe("illustrative rate bands", () => {
  it.each([
    [649, "Below 650", 9.75],
    [650, "650 to 699", 8.75],
    [699, "650 to 699", 8.75],
    [700, "700 to 749", 8.25],
    [749, "700 to 749", 8.25],
    [750, "750 to 799", 7.85],
    [799, "750 to 799", 7.85],
    [800, "800 and above", 7.65],
  ])("maps score %i to %s", (score, label, ratePct) => {
    expect(bandFor(score).label).toBe(label);
    expect(bandFor(score).ratePct).toBe(ratePct);
  });

  it("returns the next band or null at the top band", () => {
    expect(nextBand(649)?.min).toBe(650);
    expect(nextBand(800)).toBeNull();
  });

  it("computes score value and a range across band boundaries", () => {
    const impact = rateImpact({ principal: 5_000_000, months: 240, scoreFrom: 662, scoreTo: 705 });
    expect(impact.bandFrom.ratePct).toBe(8.75);
    expect(impact.bandTo.ratePct).toBe(8.25);
    expect(impact.emiDiff).toBeGreaterThan(0);
    expect(impact.interestDiff).toBeGreaterThan(0);

    const range = rateImpactRange({
      principal: 5_000_000,
      months: 240,
      score: 662,
      scoreImpact: [5, 50],
    });
    expect(range.min.bandTo.ratePct).toBe(8.75);
    expect(range.max.bandTo.ratePct).toBe(8.25);
  });

  it("shows a reprice opportunity for Meera and hides a sub-threshold gap", () => {
    const meera = loadPersonas().meera;
    const loan = meera.profile.homeLoan!;
    const opportunity = repriceOpportunity({
      principal: loan.amount,
      months: loan.tenureMonths,
      currentRatePct: loan.currentRatePct!,
      score: meera.score!,
    });
    expect(opportunity?.bandRatePct).toBe(7.85);
    expect(opportunity?.gapPct).toBeCloseTo(1.05);
    expect(repriceOpportunity({ principal: 1000000, months: 120, currentRatePct: 8.0, score: 790 })).toBeNull();
  });
});
