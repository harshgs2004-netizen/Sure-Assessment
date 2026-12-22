import { describe, expect, it } from "vitest";
import { generateActions } from "../lib/actions/generate";
import { rankActions } from "../lib/actions/rank";
import { simulatePayment } from "../lib/actions/simulate";
import { utilisationImpact } from "../lib/actions/impact";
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
  it("uses multiple graduated utilisation tiers when a paydown crosses them", () => {
    expect(utilisationImpact(85, 29)).toEqual([17, 38]);
    expect(utilisationImpact(49, 9)).toEqual([8, 20]);
  });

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

  it("schedules multiple card paydowns sequentially within one shared monthly budget", () => {
    const actions = rankActions(personas.rohan, 5000).filter((action) => action.type === "PAYDOWN" && action.accountId);
    expect(actions.length).toBeGreaterThanOrEqual(2);
    for (let index = 1; index < actions.length; index += 1) {
      expect(actions[index].params.startMonth).toBe(Number(actions[index - 1].params.startMonth) + Number(actions[index - 1].params.monthsNeeded));
    }
    const plan = templatePlan(actions, personas.rohan).plan;
    expect(plan[0].steps[0]).toContain("per month");
    expect(plan[1].timeframe).toContain("After the previous card step");
  });

  it("keeps overdue payments due now and out of the monthly budget sequence", () => {
    const overdueLoan = {
      ...personas.rohan.accounts.find((account) => account.type !== "CREDIT_CARD")!,
      id: "budget-overdue-loan",
      overdueAmount: 10000,
    };
    const report = { ...personas.rohan, accounts: [...personas.rohan.accounts, overdueLoan] };
    const actions = rankActions(report, 5000);
    const overdue = actions.find((action) => action.type === "CLEAR_OVERDUE");
    const cardPaydown = actions.find((action) => action.type === "PAYDOWN" && action.accountId);
    expect(overdue?.params.monthsNeeded).toBeUndefined();
    expect(cardPaydown?.params.startMonth).toBe(1);
    expect(templatePlan([overdue!], report).plan[0].steps[1]).toContain("overdue amount now");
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

  it("distinguishes paydown steps for separate cards from the same lender", () => {
    const firstCard = personas.rohan.accounts.find((account) => account.type === "CREDIT_CARD");
    expect(firstCard).toBeDefined();
    const secondCard = { ...firstCard!, id: "same-lender-card-2", accountNumberMasked: "XXXX9876" };
    const report = { ...personas.rohan, accounts: [...personas.rohan.accounts, secondCard] };
    const actions = [firstCard!, secondCard].map((account) => ({
      id: `PAYDOWN-${account.id}`,
      type: "PAYDOWN" as const,
      accountId: account.id,
      params: { payNeeded: 1000, currentUtilisation: 71, newUtilisation: 30, targetUtilisationPct: 30 },
      scoreImpact: [0, 5] as [number, number],
      effort: 2 as const,
      urgency: 2 as const,
      priority: 1,
      status: "todo" as const,
      updatedAt: "2026-01-01T00:00:00.000Z",
    }));
    const plan = templatePlan(actions, report).plan;
    expect(plan[0].title).toContain("ending");
    expect(plan[1].title).toContain("ending 9876");
    expect(plan[0].title).not.toBe(plan[1].title);
    expect(plan[0].why).not.toBe(plan[1].why);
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
