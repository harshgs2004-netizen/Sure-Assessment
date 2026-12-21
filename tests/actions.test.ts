import { describe, expect, it } from "vitest";
import { generateActions } from "../lib/actions/generate";
import { rankActions } from "../lib/actions/rank";
import { simulatePayment } from "../lib/actions/simulate";
import { templatePlan } from "../lib/actions/template";
import { loadPersonas } from "../lib/personas";
import { runRules } from "../lib/rules";
import type { Finding, Report } from "../lib/schema";

const personas = loadPersonas();

function responseMap(report: Report, ruleIds: string[], response: Finding["userResponse"]): Record<string, Finding["userResponse"]> {
  return Object.fromEntries(
    runRules(report).findings
      .filter((finding) => ruleIds.includes(finding.ruleId))
      .map((finding) => [finding.id, response]),
  );
}

describe("action candidates and ranking", () => {
  it("ranks the first expected action for each persona", () => {
    expect(rankActions(personas.rohan)[0].type).toBe("PAYDOWN");
    expect(rankActions(personas.rohan)[0].accountId).toBe("rohan-card-a");
    expect(rankActions(personas.meera)[0].type).toBe("REPRICE_REQUEST");
    expect(rankActions(personas.arjun)[0].type).toBe("PAUSE_ENQUIRIES");
    expect(rankActions(personas.vikram)[0].type).toBe("CLEAR_OVERDUE");
  });

  it("creates a dispute action only after a possible error is confirmed", () => {
    expect(rankActions(personas.sana).some((action) => action.type === "DISPUTE")).toBe(false);
    const responses = responseMap(personas.sana, ["ERR_CLOSED_BALANCE", "ERR_DUPLICATE"], "not_recognised");
    const actions = rankActions(personas.sana, undefined, responses);
    expect(actions[0].type).toBe("DISPUTE");
    expect(actions.filter((action) => action.type === "DISPUTE")).toHaveLength(2);
  });

  it("caps plans at five and gives a bonus to a score range that crosses a band", () => {
    const actions = rankActions(personas.rohan);
    expect(actions.length).toBeLessThanOrEqual(5);
    expect(actions[0].rupeeImpact?.interestSavedMin).toBe(0);
    expect(actions[0].rupeeImpact?.interestSavedMax).toBeGreaterThan(0);
  });

  it("splits a paydown into monthly amounts within the provided surplus", () => {
    const actions = rankActions(personas.rohan, 5000);
    const cardPaydown = actions.find((action) => action.id === "PAYDOWN-rohan-card-a");
    expect(cardPaydown?.params.monthsNeeded).toBe(9);
    const monthlyPlan = JSON.parse(String(cardPaydown?.params.monthlyPlan)) as number[];
    expect(monthlyPlan.reduce((sum, payment) => sum + payment, 0)).toBe(cardPaydown?.params.payNeeded);
    expect(monthlyPlan.every((payment) => payment <= 5000)).toBe(true);
  });

  it("does not attach interest savings when no band changes", () => {
    const actions = rankActions(personas.arjun);
    expect(actions.find((action) => action.type === "PAUSE_ENQUIRIES")?.rupeeImpact).toBeUndefined();
  });

  it("renders a deterministic template fallback from the ranked actions", () => {
    const actions = rankActions(personas.rohan);
    const plan = templatePlan(actions, personas.rohan);
    expect(plan.plan).toHaveLength(actions.length);
    expect(plan.plan[0].actionId).toBe(actions[0].id);
    expect(plan.summary).toContain("estimates");
  });
});

describe("what-if payment simulator", () => {
  it("handles zero, partial, full, and over-payment", () => {
    const report = personas.rohan;
    const account = report.accounts[0];
    const zero = simulatePayment(report, account.id, 0);
    expect(zero.newBalance).toBe(account.currentBalance);
    const partial = simulatePayment(report, account.id, 10000);
    expect(partial.newBalance).toBe(account.currentBalance - 10000);
    expect(partial.newUtilisationCard).toBeLessThan(account.currentBalance / (account.creditLimit ?? 1) * 100);
    const full = simulatePayment(report, account.id, account.currentBalance);
    expect(full.newBalance).toBe(0);
    const over = simulatePayment(report, account.id, account.currentBalance + 10000);
    expect(over.newBalance).toBe(0);
    expect(over.newUtilisationCard).toBe(0);
  });

  it("returns null utilisation for a zero-limit card and hides loan impact without loan context", () => {
    const reportWithZeroLimit = {
      ...personas.rohan,
      accounts: personas.rohan.accounts.map((account) => account.id === "rohan-card-a" ? { ...account, creditLimit: 0 } : account),
    } as Report;
    const zeroLimit = simulatePayment(reportWithZeroLimit, "rohan-card-a", 0);
    expect(zeroLimit.newUtilisationCard).toBeNull();

    const noLoanReport = {
      ...personas.arjun,
      profile: { ...personas.arjun.profile, homeLoan: undefined },
    } as Report;
    const noLoan = simulatePayment(noLoanReport, "arjun-card-a", 10000);
    expect(noLoan.band?.before.label).toBe("700 to 749");
    expect(noLoan.rate).toBeUndefined();
  });

  it("returns estimated EMI and interest impact when a home loan context exists", () => {
    const simulation = simulatePayment(personas.rohan, "rohan-card-a", 45000);
    expect(simulation.band?.afterMax.label).toBe("700 to 749");
    expect(simulation.rate?.max.emiDiff).toBeGreaterThan(0);
    expect(simulation.rate?.max.interestDiff).toBeGreaterThan(0);
  });
});
