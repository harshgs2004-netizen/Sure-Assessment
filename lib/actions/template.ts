import { formatInr, formatPct } from "../format";
import type { Action, Report } from "../schema";

export type TemplatePlanItem = {
  actionId: string;
  title: string;
  why: string;
  steps: string[];
  timeframe: string;
};

export type TemplatePlan = { plan: TemplatePlanItem[]; summary: string };

function accountLabel(account: Report["accounts"][number] | undefined, report: Report): string {
  if (account?.type !== "CREDIT_CARD") return account?.lender ?? "this account";
  const sameLenderCards = report.accounts.filter((item) =>
    item.status === "ACTIVE" &&
    item.type === "CREDIT_CARD" &&
    item.lender.trim().toLowerCase() === account.lender.trim().toLowerCase(),
  );
  if (sameLenderCards.length < 2) return `${account.lender} card`;
  const suffix = account.accountNumberMasked.match(/([A-Z0-9]{4})$/i)?.[1];
  if (suffix) return `${account.lender} card ending ${suffix}`;
  const entry = sameLenderCards.findIndex((item) => item.id === account.id) + 1;
  return `${account.lender} card (${entry} of ${sameLenderCards.length})`;
}

function paymentSchedule(action: Action): number[] | undefined {
  if (typeof action.params.monthlyPlan !== "string") return undefined;
  try {
    const value: unknown = JSON.parse(action.params.monthlyPlan);
    return Array.isArray(value) && value.every((amount) => typeof amount === "number" && Number.isFinite(amount) && amount >= 0)
      ? value as number[]
      : undefined;
  } catch {
    return undefined;
  }
}

export function templatePlan(actions: Action[], report: Report): TemplatePlan {
  const plan = actions.map((action) => {
    const account = report.accounts.find((item) => item.id === action.accountId);
    const label = accountLabel(account, report);

    switch (action.type) {
      case "CLEAR_OVERDUE": {
        const due = Number(action.params.overdueAmount ?? account?.overdueAmount ?? 0);
        const monthlyPlan = paymentSchedule(action);
        const monthsNeeded = typeof action.params.monthsNeeded === "number" ? action.params.monthsNeeded : undefined;
        const startMonth = typeof action.params.startMonth === "number" ? action.params.startMonth : 1;
        const paymentInstruction = monthlyPlan && monthsNeeded
          ? `Set aside about ${formatInr(monthlyPlan[0] ?? 0)} per month for ${monthsNeeded} ${monthsNeeded === 1 ? "month" : "months"} toward the overdue amount.`
          : `Pay or arrange the ${formatInr(due)} overdue amount if it is correct.`;
        return {
          actionId: action.id,
          title: `Address the overdue amount on ${label}`,
          why: `The report shows ${formatInr(due)} overdue on this account.`,
          steps: ["Check the amount and due date with the lender.", paymentInstruction, "Keep the receipt or payment confirmation."],
          timeframe: monthsNeeded
            ? startMonth > 1
              ? `After the previous payment step; about ${monthsNeeded} months starting around month ${startMonth}`
              : `About ${monthsNeeded} ${monthsNeeded === 1 ? "month" : "months"}; confirm due dates with the lender`
            : "As soon as practical",
        };
      }
      case "AUTOPAY":
        return {
          actionId: action.id,
          title: "Set up reminders or automatic payments",
          why: action.params.maintenance === "true"
            ? "A regular payment reminder can help you keep your history on track."
            : "A recent late payment appears in the report, so making future due dates easier to track may help.",
          steps: ["Check the next due date for each active account.", "Set a reminder or enable automatic payment with your lender.", "Keep enough funds available before the due date."],
          timeframe: "Before the next due date",
        };
      case "PAYDOWN": {
        const pay = Number(action.params.payNeeded ?? action.params.totalNeeded ?? 0);
        const usePct = Number(action.params.newUtilisation ?? action.params.targetUtilisationPct ?? 0);
        const monthlyPlan = paymentSchedule(action);
        const monthsNeeded = typeof action.params.monthsNeeded === "number" ? action.params.monthsNeeded : undefined;
        const startMonth = typeof action.params.startMonth === "number" ? action.params.startMonth : 1;
        const target = typeof action.params.targetUtilisationPct === "number"
          ? `${formatPct(action.params.targetUtilisationPct, 0)} or less`
          : "a lower share of the combined card limits";
        const paymentInstruction = monthlyPlan && monthsNeeded
          ? `Set aside about ${formatInr(monthlyPlan[0] ?? 0)} per month for ${monthsNeeded} ${monthsNeeded === 1 ? "month" : "months"} toward ${label}.`
          : `Plan a payment of about ${formatInr(pay)} toward ${label}.`;
        return {
          actionId: action.id,
          title: action.accountId ? `Bring ${label} below 30% use` : "Bring card use below 30% overall",
          why: action.accountId
            ? `The ${label} is using ${formatPct(Number(action.params.currentUtilisation ?? 0))} of its limit. Paying down the balance can lower that share.`
            : "The combined card balances use a large share of the available limits.",
          steps: [
            paymentInstruction,
            `Aim for ${target}${usePct ? `; the estimated new use is ${formatPct(usePct)}` : ""}.`,
            "Keep the card open if it has no fee or other downside, and avoid adding new balances while paying it down.",
          ],
          timeframe: monthsNeeded
            ? startMonth > 1
              ? `After the previous card step; about ${monthsNeeded} months starting around month ${startMonth}`
              : `About ${monthsNeeded} ${monthsNeeded === 1 ? "month" : "months"}; estimate excludes interest and new spending`
            : "When your budget allows",
        };
      }
      case "KEEP_OPEN":
        return {
          actionId: action.id,
          title: `Keep ${label} open if it has no downside`,
          why: "An older active account can contribute to the age of your credit history.",
          steps: ["Check whether the account has a fee or other cost.", "If it is useful and affordable, keep it open.", "Continue paying it on time."],
          timeframe: "Ongoing",
        };
      case "PAUSE_ENQUIRIES":
        return {
          actionId: action.id,
          title: "Pause new credit applications for now",
          why: `The report shows ${Number(action.params.enquiryCount ?? 0)} recent credit checks.`,
          steps: ["Avoid applications you do not need.", "Compare options before authorising a lender credit check.", "Revisit borrowing plans after recent enquiries have had time to age."],
          timeframe: "For the next few months",
        };
      case "DISPUTE":
        return {
          actionId: action.id,
          title: `Prepare a report correction request for ${label}`,
          why: "You marked a possible reporting error as something you do not recognise.",
          steps: ["Gather the account details and documents that support your correction.", "Review the draft carefully and replace any placeholders.", "Send it to the bureau or lender only after checking the facts."],
          timeframe: "After reviewing your evidence",
        };
      case "DIVERSIFY_MIX":
        return {
          actionId: action.id,
          title: "Review your credit mix without borrowing just for a score",
          why: "The active report shows a limited mix of account types.",
          steps: ["Focus first on paying current accounts on time.", "Do not take a loan solely to change your credit mix.", "Review your report again when your needs or accounts change."],
          timeframe: "When you next review your report",
        };
      case "CLEAR_EMI": {
        const emiAmount = Number(action.params.emiAmount ?? 0);
        return {
          actionId: action.id,
          title: `Review whether you can clear ${label}`,
          why: `This account has a monthly EMI of ${formatInr(emiAmount)}. Clearing it could increase estimated EMI capacity.`,
          steps: ["Check the lender's current foreclosure amount and any fees.", "Compare the cost with your monthly budget.", "Only proceed if it fits your financial situation."],
          timeframe: "Before making an extra repayment",
        };
      }
      case "REPRICE_REQUEST":
        return {
          actionId: action.id,
          title: "Ask your lender to review your home loan rate",
          why: "Your current rate is above the illustrative band linked to this score.",
          steps: ["Review the loan and score details shown in the reprice card.", "Draft a short request for a rate review.", "The lender decides whether to change the rate."],
          timeframe: "When you are ready to contact the lender",
        };
    }
  });
  return {
    plan,
    summary: plan.length === 0
      ? "No priority actions were identified from the information provided."
      : `Here are ${plan.length} prioritised steps based on the report and details provided. All score and loan impacts are estimates.`,
  };
}
