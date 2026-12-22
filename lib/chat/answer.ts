import { aggregateObligations, computeFoir, emiCapacity, eligibleLoan } from "../finance/foir";
import { emi } from "../finance/emi";
import { bandFor, repriceOpportunity } from "../finance/rateBands";
import { simulatePayment } from "../actions/simulate";
import { rankActions } from "../actions/rank";
import { simulateCloseCard } from "../finance/closeCard";
import { runRules } from "../rules";
import { formatInr, formatPct } from "../format";
import type { Report } from "../schema";

export type ChatReply = { answer: string; kind: "loan_check" | "score_plan" | "paydown" | "report" | "definition" | "fallback"; facts: Record<string, string | number> };
export type ChatTurn = { role: "user" | "assistant"; text: string };

function amountFrom(text: string): number | undefined {
  const match = text.match(/(?:₹\s*)?(\d[\d,]*(?:\.\d+)?)\s*(lakh|lac|crore|cr|thousand|k)?/i);
  if (!match) return undefined;
  const n = Number(match[1].replaceAll(",", ""));
  if (!Number.isFinite(n)) return undefined;
  const unit = match[2]?.toLowerCase();
  return Math.round(n * (unit === "crore" || unit === "cr" ? 10_000_000 : unit === "lakh" || unit === "lac" ? 100_000 : unit === "thousand" || unit === "k" ? 1_000 : 1));
}

function moneyLine(amount: number): string { return formatInr(Math.round(amount)); }

function requestedTenureMonths(text: string, fallback: number): number {
  const match = text.match(/\b(\d+(?:\.\d+)?)\s*(years?|yrs?|months?|mos?)\b/i);
  if (!match) return fallback;
  const value = Number(match[1]);
  return Math.max(1, Math.round(value * (/^(?:y|yr|yrs|year|years)$/i.test(match[2]) ? 12 : 1)));
}

function latestAssistantScore(history: ChatTurn[]): number | undefined {
  for (const turn of history.slice(-16).reverse()) {
    if (turn.role !== "assistant") continue;
    const match = turn.text.match(/(?:report\s+(?:shows|has)|score\s+(?:is|was|of))\s*(?:a\s+score\s+of\s*)?(\d{3})/i);
    if (match) return Number(match[1]);
  }
  return undefined;
}

export function answerCreditQuestion(report: Report, message: string, history: ChatTurn[] = []): ChatReply {
  const q = message.toLowerCase();
  const facts: ChatReply["facts"] = {};
  if ((/what(?:'s| is) my score|show.*score|current score/.test(q)) && !/(loan|borrow|home|emi|mortgage)/i.test(q)) {
    if (report.score === null) return { kind: "report", facts, answer: "This report does not include a credit score. Check the latest report from your bureau for one." };
    facts.score = report.score;
    return { kind: "report", facts, answer: `Your ${report.bureau} report shows a score of ${report.score}.` };
  }
  if (/overdue|past due/.test(q)) {
    const overdue = report.accounts.filter((account) => account.overdueAmount > 0);
    if (overdue.length === 0) return { kind: "report", facts, answer: "This report lists no overdue amount." };
    overdue.forEach((account, index) => { facts[`overdue${index + 1}`] = account.overdueAmount; });
    return { kind: "report", facts, answer: `The report lists these amounts to address now: ${overdue.map((account) => `${account.lender} ${moneyLine(account.overdueAmount)}`).join(", ")}. Confirm each amount with the lender.` };
  }
  if (/reprice|lower.*rate|reduce.*rate/.test(q)) {
    const loan = report.profile.homeLoan;
    if (!loan || loan.kind !== "existing" || loan.currentRatePct === undefined || report.score === null) return { kind: "report", facts, answer: "I can’t estimate a reprice from this report because it lacks an existing home loan rate or a score. Check the current rate in your loan statement." };
    const result = repriceOpportunity({ principal: loan.amount, months: loan.tenureMonths, currentRatePct: loan.currentRatePct, score: report.score });
    if (!result) return { kind: "report", facts, answer: "This report does not show a large enough gap between the current home loan rate and its illustrative score band to estimate a reprice saving. Ask your lender about any review fees and available options." };
    facts.emiSaving = result.emiDiff; facts.interestSaving = result.interestDiff;
    return { kind: "report", facts, answer: `Your current home loan rate is ${loan.currentRatePct}%. The illustrative ${bandFor(report.score).ratePct}% band implies an estimated EMI difference of ${moneyLine(result.emiDiff)} per month and interest difference of ${moneyLine(result.interestDiff)} over the remaining ${loan.tenureMonths} months. Ask your lender whether a rate review is available; this is not an offer.` };
  }
  if (/close|cancel/.test(q) && /card/.test(q)) {
    const activeCards = report.accounts.filter((a) => a.type === "CREDIT_CARD" && a.status === "ACTIVE");
    const oldest = activeCards.slice().sort((a, b) => Date.parse(a.openedOn) - Date.parse(b.openedOn))[0];
    const card = /oldest/.test(q) ? oldest : activeCards.find((a) => q.includes(a.lender.toLowerCase()));
    if (card) {
      const sim = simulateCloseCard(report, card.id);
      facts.balance = sim.balance;
      if (sim.combinedUtilisationBefore !== null) facts.utilisationBefore = sim.combinedUtilisationBefore;
      if (sim.combinedUtilisationAfter !== null) facts.utilisationAfter = sim.combinedUtilisationAfter;
      return { kind: "report", facts, answer: `Closing the ${sim.lender} card would change combined card utilisation from ${sim.combinedUtilisationBefore === null ? "unknown" : formatPct(sim.combinedUtilisationBefore)} to ${sim.combinedUtilisationAfter === null ? "unknown" : formatPct(sim.combinedUtilisationAfter)}. ${sim.balance > 0 ? `It has a ${moneyLine(sim.balance)} balance, which would need to be repaid first.` : "It has no reported balance."}${sim.isOldest ? " It is your oldest active account, so closing it affects credit age." : ""}` };
    }
  }
  const target = q.match(/\b(?:score|reach|target|want)\D{0,16}(\d{3})\b/)?.[1];
  if (target && /score|reach|target|want/.test(q)) {
    const current = report.score;
    const monthlyPhrase = message.match(/(?:₹\s*[\d,]+(?:\.\d+)?\s*(?:k|thousand|lakh|lac)?\s*(?:per month|monthly|\/month|a month)|(?:monthly budget|per month|a month)[^\d]{0,12}(?:₹\s*)?[\d,]+(?:\.\d+)?\s*(?:k|thousand|lakh|lac)?)/i)?.[0];
    const monthlyBudget = monthlyPhrase ? amountFrom(monthlyPhrase) : report.profile.monthlySurplus;
    const ranked = rankActions(report, monthlyBudget);
    const actions = ranked.filter((action) => action.scoreImpact[1] > 0).slice(0, 3);
    if (current === null) return { kind: "score_plan", facts, answer: "I can’t build a score plan because this report has no score. Check the latest bureau report for a score, then ask me again with your target." };
    const wanted = Number(target);
    const gap = wanted - current;
    facts.currentScore = current; facts.targetScore = wanted; facts.gap = gap;
    if (gap <= 0) return { kind: "score_plan", facts, answer: `${wanted} is at or below your current score of ${current}. Your report has no higher target gap to close.` };
    const accountLabel = (accountId?: string) => {
      const account = report.accounts.find((item) => item.id === accountId);
      if (!account) return "the account in your report";
      const sameLenderCards = account.type === "CREDIT_CARD" ? report.accounts.filter((item) => item.type === "CREDIT_CARD" && item.lender.toLowerCase() === account.lender.toLowerCase()) : [];
      const suffix = account.accountNumberMasked.match(/([A-Z0-9]{4})$/i)?.[1];
      const name = account.type === "CREDIT_CARD" ? `${account.lender} card${sameLenderCards.length > 1 && suffix ? ` ending ${suffix}` : ""}` : account.lender;
      return name;
    };
    const levers = actions.map((action, index) => {
      const impact = `estimated ${action.scoreImpact[0]}–${action.scoreImpact[1]} points`;
      facts[`lever${index + 1}ImpactMin`] = action.scoreImpact[0];
      facts[`lever${index + 1}ImpactMax`] = action.scoreImpact[1];
      if (action.type === "PAYDOWN") {
        const account = report.accounts.find((item) => item.id === action.accountId);
        const currentUse = typeof action.params.currentUtilisation === "number" ? action.params.currentUtilisation : account?.creditLimit ? (account.currentBalance / account.creditLimit) * 100 : undefined;
        const payment = Number(action.params.payNeeded ?? action.params.totalNeeded ?? 0);
        facts[`lever${index + 1}Payment`] = payment;
        if (currentUse !== undefined) facts[`lever${index + 1}Utilisation`] = currentUse;
        const schedule = typeof action.params.monthsNeeded === "number" && typeof action.params.monthlyPlan === "string"
          ? (() => {
              try {
                const payments = JSON.parse(action.params.monthlyPlan as string) as number[];
                return ` Schedule about ${moneyLine(payments[0] ?? 0)} per month for ${action.params.monthsNeeded} months, starting in month ${action.params.startMonth ?? 1}.`;
              } catch { return ""; }
            })()
          : "";
        return `${index + 1}. Pay ${moneyLine(payment)} toward ${accountLabel(action.accountId)}${currentUse === undefined ? "" : `, currently at ${formatPct(currentUse)} utilisation, to bring it below 30%`}.${schedule}`;
      }
      if (action.type === "CLEAR_OVERDUE") {
        const due = Number(action.params.overdueAmount ?? 0);
        facts[`lever${index + 1}Overdue`] = due;
        return `${index + 1}. Confirm and pay the ${moneyLine(due)} overdue on ${accountLabel(action.accountId)} now; estimated impact ${impact}.`;
      }
      if (action.type === "PAUSE_ENQUIRIES") {
        const count = Number(action.params.enquiryCount ?? 0);
        facts[`lever${index + 1}Enquiries`] = count;
        return `${index + 1}. Pause applications for now; ${count} recent enquiries appear in your report. Estimated impact ${impact}.`;
      }
      if (action.type === "DISPUTE") return `${index + 1}. Review the possible reporting error on ${accountLabel(action.accountId)} and dispute it only if the details are wrong; estimated impact ${impact}.`;
      return `${index + 1}. ${action.type === "AUTOPAY" ? `Set a reminder or autopay for ${accountLabel(action.accountId)} before its due date` : `Review ${accountLabel(action.accountId)} in your report`}; estimated impact ${impact}.`;
    }).join("\n");
    const potential = actions.reduce((sum, action) => sum + action.scoreImpact[1], 0);
    const feasibility = gap <= potential * 0.5 ? "The visible steps put the target within reach if the estimates hold." : gap <= potential ? "This is a stretch based on the visible steps in your report." : "The visible steps do not account for the full gap; most of the change would depend on your credit history over time.";
    const lateAction = ranked.find((action) => action.type === "AUTOPAY" && action.scoreImpact[1] > 0);
    const lateStep = lateAction ? `\n${actions.length + 1}. Your report also flags recent payment history on ${accountLabel(lateAction.accountId)}. Check its next due date and keep each payment on time.` : "";
    const paydownOnly = actions.length > 0 && actions.every((action) => action.type === "PAYDOWN");
    const impactNote = paydownOnly
      ? `Each card paydown has an estimated impact of ${actions[0].scoreImpact[0]}–${actions[0].scoreImpact[1]} points.`
      : "The listed score impact ranges are estimates.";
    const budgetPrompt = actions.some((action) => action.type === "PAYDOWN") && !monthlyBudget
      ? " If paying these amounts together does not fit, tell me your monthly budget and I can sequence the card payments."
      : "";
    return { kind: "score_plan", facts, answer: `${wanted} is ${gap} points above your current score of ${current}. ${feasibility}\n\n${levers || "Your report has no score action with a positive estimated impact."}${lateStep}\n\n${impactNote} Estimates overlap, so do not add them together or assume these steps will move your score to ${wanted}.${budgetPrompt}` };
  }

  const loanAmount = amountFrom(message);
  if (loanAmount && /(loan|borrow|home|emi|mortgage)/i.test(q)) {
    const loanType = /personal loan/i.test(q) ? "personal" : /auto loan|car loan/i.test(q) ? "auto" : "home";
    const typedRate = q.match(/(\d+(?:\.\d+)?)\s*%/);
    if (loanType !== "home" && !typedRate) {
      const overdue = report.accounts.filter((account) => account.overdueAmount > 0).map((account) => `${account.lender} ${moneyLine(account.overdueAmount)}`);
      return { kind: "loan_check", facts: { amount: loanAmount }, answer: `I can check credit readiness for a ${moneyLine(loanAmount)} ${loanType} loan, but need the annual rate you want me to use for an EMI estimate. ${report.score === null ? "Your report has no score." : `Your reported score is ${report.score}.`}${overdue.length ? ` Reported overdue amounts to address now: ${overdue.join(", ")}.` : " No overdue amount is listed in this report."}` };
    }
    const months = requestedTenureMonths(message, report.profile.homeLoan?.tenureMonths ?? 240);
    const score = report.score ?? 700;
    const rate = typedRate ? Number(typedRate[1]) : bandFor(score).ratePct;
    const payment = emi(loanAmount, rate, months);
    const income = report.profile.monthlyNetIncome;
    const obligations = aggregateObligations(report.accounts, undefined, report.profile.additionalMonthlyEmis ?? 0).total;
    facts.amount = loanAmount; facts.emi = payment; facts.tenureMonths = months; facts.ratePct = rate;
    if (income === undefined || income <= 0) return { kind: "loan_check", facts, answer: `For a home loan, ${moneyLine(loanAmount)} over ${months} months at an illustrative ${rate}% rate has an estimated EMI of ${moneyLine(payment)}. I can’t check affordability because monthly income is missing from your report. Add your net monthly income to get an estimate.` };
    const cap = report.profile.foirCapPct ?? 50;
    const foirNow = computeFoir(obligations, income) * 100;
    const foirAfter = ((obligations + payment) / income) * 100;
    const maxAmount = eligibleLoan(emiCapacity(income, obligations, cap), rate, months);
    facts.income = income; facts.obligations = obligations; facts.foirNow = foirNow; facts.foirAfter = foirAfter; facts.maxLoan = maxAmount;
    const within = foirAfter <= cap;
    const rateNote = typedRate ? `the ${rate}% rate you supplied` : `the illustrative ${rate}% band rate`;
    const reportFindings = runRules(report).findings;
    const late60 = report.accounts.flatMap((account) => account.paymentHistory
      .filter((entry) => entry.dpd >= 60 && (() => {
        const reportMonth = Number(report.reportDate.slice(0, 4)) * 12 + Number(report.reportDate.slice(5, 7));
        const entryMonth = Number(entry.month.slice(0, 4)) * 12 + Number(entry.month.slice(5, 7));
        return reportMonth - entryMonth >= 0 && reportMonth - entryMonth <= 12;
      })())
      .map((entry) => ({ lender: account.lender, month: entry.month, dpd: entry.dpd })));
    const overdueAccounts = report.accounts.filter((account) => account.overdueAmount > 0);
    const criticalCertain = reportFindings.some((finding) => finding.severity === "critical" && finding.confidence === "certain");
    const highCertain = reportFindings.some((finding) => finding.severity === "high" && finding.confidence === "certain");
    const unresolvedPossible = reportFindings.some((finding) => finding.confidence === "possible" && finding.userResponse !== "recognised");
    const reportMonth = Number(report.reportDate.slice(0, 4)) * 12 + Number(report.reportDate.slice(5, 7));
    const recentEnquiries = report.enquiries.filter((enquiry) => {
      const enquiryMonth = Number(enquiry.date.slice(0, 4)) * 12 + Number(enquiry.date.slice(5, 7));
      return reportMonth - enquiryMonth >= 0 && reportMonth - enquiryMonth <= 6;
    }).length;
    const scoreBand = report.score === null ? undefined : bandFor(report.score);
    const declineRisk = scoreBand !== undefined && "declineRisk" in scoreBand && scoreBand.declineRisk === true;
    const blockers = [
      ...(overdueAccounts.length ? overdueAccounts.map((account) => `reported overdue ${moneyLine(account.overdueAmount)} on ${account.lender}`) : []),
      ...(criticalCertain ? ["a critical confirmed report finding"] : []),
      ...(declineRisk ? ["the current score is in the model’s decline-risk band"] : []),
      ...late60.map((entry) => `a ${entry.dpd}-day late payment on ${entry.lender} in ${entry.month}`),
      ...(highCertain ? ["a high-severity confirmed report finding"] : []),
      ...(unresolvedPossible ? ["a possible report error that has not been recognised as accurate"] : []),
      ...(recentEnquiries >= 3 ? [`${recentEnquiries} enquiries in the last 6 months`] : []),
      ...(!within ? [`estimated FOIR of ${formatPct(foirAfter)} exceeds the ${cap}% planning cap`] : []),
    ];
    const readiness = overdueAccounts.length || criticalCertain || declineRisk || late60.length ? "NOT_YET" : highCertain || unresolvedPossible || recentEnquiries >= 3 || !within ? "FIX_FIRST" : "READY_TO_APPLY";
    const previousScore = latestAssistantScore(history);
    facts.score = score; facts.readiness = readiness; facts.blockers = blockers.join("; ");
    facts.foirCap = cap; facts.capacity = emiCapacity(income, obligations, cap); facts.tenureMonths = months;
    const amountWords = moneyLine(loanAmount);
    const assumption = loanType === "home" && !/home loan|mortgage/i.test(q) ? " I assumed a home loan." : "";
    const scoreSummary = report.score === null
      ? "Report score: not available"
      : `Report score used: ${report.score}${previousScore !== undefined && previousScore !== report.score ? ` (the earlier chat said ${previousScore})` : ""}`;
    const capacitySummary = within
      ? `- This EMI fits the ${cap}% planning cap.`
      : `- This EMI exceeds the ${cap}% planning cap. Available room is about ${moneyLine(emiCapacity(income, obligations, cap))} per month, supporting an estimated loan of about ${moneyLine(maxAmount)} at the same rate and tenure.`;
    const nextSteps = [
      ...(overdueAccounts.length ? ["- Confirm the overdue amount with the lender, resolve any amount owed, and request an updated bureau report."] : []),
      ...(late60.length || criticalCertain || highCertain ? ["- Review the late-payment history and confirmed findings against lender statements; dispute any item that is inaccurate."] : []),
      ...(unresolvedPossible ? ["- Verify the possible report error and dispute it if the reported details are wrong."] : []),
      ...(recentEnquiries >= 3 ? ["- Avoid new applications while you address these items and let recent enquiries age."] : []),
      ...(!within ? ["- Recheck affordability with a smaller loan amount or lower existing monthly obligations."] : []),
    ];
    const answer = [
      "Loan estimate",
      `- Requested amount: ${amountWords} over ${months} months`,
      `- Rate used: ${rateNote}`,
      `- Estimated EMI: ${moneyLine(payment)} per month`,
      "",
      "Affordability",
      `- ${scoreSummary}`,
      `- Net monthly income: ${moneyLine(income)}`,
      `- Current monthly obligations: ${moneyLine(obligations)}`,
      `- Current FOIR: ${formatPct(foirNow)}; with this EMI: ${formatPct(foirAfter)}`,
      capacitySummary,
      "",
      "Credit readiness",
      `- Estimated status: ${readiness}`,
      "",
      "What to address",
      ...(blockers.length ? blockers.map((blocker) => `- ${blocker}`) : ["- No material credit-readiness flags were found in this report."]),
      "",
      "Suggested next steps",
      ...(nextSteps.length ? nextSteps : ["- Confirm the lender's rate and eligibility requirements before applying."]),
      "",
      "Lender note",
      `- This is a report-based estimate, not an approval. A lender sets its own rate and eligibility.${assumption}`,
    ].join("\n");
    return { kind: "loan_check", facts, answer };
  }

  if (/(pay|payment|what if|utilisation|utilization)/i.test(q)) {
    const card = report.accounts.find((a) => a.type === "CREDIT_CARD" && a.status === "ACTIVE" && (q.includes(a.lender.toLowerCase()) || q.includes(a.accountNumberMasked.slice(-4).toLowerCase())));
    const paid = amountFrom(message);
    if (card && paid !== undefined) {
      const sim = simulatePayment(report, card.id, paid);
      facts.payment = paid; facts.newBalance = sim.newBalance; facts.scoreMin = sim.scoreImpact[0]; facts.scoreMax = sim.scoreImpact[1];
      return { kind: "paydown", facts, answer: `Paying ${moneyLine(paid)} on the ${card.lender} card would leave about ${moneyLine(sim.newBalance)} and change its utilisation to ${sim.newUtilisationCard === null ? "unknown" : formatPct(sim.newUtilisationCard)}. The estimated score impact is ${sim.scoreImpact[0]}–${sim.scoreImpact[1]} points; bureau outcomes can differ.` };
    }
  }

  if (/what is dpd|\bdpd\b/.test(q)) return { kind: "definition", facts, answer: "DPD means days past due: how many days a payment was late. The report’s payment history shows DPD values by account and month." };
  if (/utilisation|utilization/.test(q) && !/what if|if i pay|pay .*card/.test(q)) return { kind: "definition", facts, answer: "Card utilisation is the balance divided by the card limit. Lower balances relative to limits are generally healthier; a card limit is not a spending target." };
  if (/credit mix/.test(q)) return { kind: "definition", facts, answer: "Credit mix describes the kinds of credit in a report, such as cards and secured or unsecured loans. It is not a reason to borrow money you do not need." };
  if (/credit age|oldest card|close.*oldest/.test(q)) return { kind: "definition", facts, answer: "Credit age describes how long accounts have been open and used. Closing an older account may affect the age of your credit history; check for fees and other downsides before deciding." };
  if (/enquir|hard.*soft/.test(q)) return { kind: "definition", facts, answer: "An enquiry is a lender’s recorded check of a credit report, often after a credit application. This report shows enquiries, but does not identify whether a check was hard or soft." };
  if (/what is foir|\bfoir\b/.test(q)) {
    const obligations = aggregateObligations(report.accounts, undefined, report.profile.additionalMonthlyEmis ?? 0).total;
    const income = report.profile.monthlyNetIncome;
    facts.obligations = obligations;
    return { kind: "definition", facts, answer: income ? `FOIR compares monthly obligations with net income. Your report has ${moneyLine(obligations)} in estimated monthly obligations and ${moneyLine(income)} in net income (${formatPct(computeFoir(obligations, income) * 100)}). Lenders may calculate it differently.` : "FOIR compares monthly obligations with net income. Your report is missing net monthly income, so I can’t calculate your ratio." };
  }
  if (/why.*score|score.*why/.test(q) && report.score !== null) {
    const actions = rankActions(report).slice(0, 3);
    facts.score = report.score;
    return { kind: "report", facts, answer: `Your reported score is ${report.score}. The clearest items to review are ${actions.map((a) => a.type === "PAYDOWN" ? "card utilisation" : a.type === "CLEAR_OVERDUE" ? "an overdue amount" : a.type === "PAUSE_ENQUIRIES" ? "recent enquiries" : a.type === "DISPUTE" ? "a possible reporting error" : "payment history").join(", ") || "the factors listed in your report"}. These items explain report signals; the bureau’s scoring formula is not available here.` };
  }

  return { kind: "fallback", facts, answer: "I can help with your credit report, score, loan affordability, and card what-ifs. Ask about a loan amount, a score target, an account payment, FOIR, or DPD." };
}
