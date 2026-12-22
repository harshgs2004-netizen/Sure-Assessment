"use client";

import { useState } from "react";
import { CheckCircle2, Circle, ChevronDown, ChevronUp } from "lucide-react";
import { templatePlan } from "@/lib/actions/template";
import type { ReportAnalysis } from "@/lib/analyse";
import type { Action } from "@/lib/schema";
import type { PlanResponse } from "@/lib/ai/validate";
import { formatInr, formatPct } from "@/lib/format";
import { EstimateLabel, SectionHeading } from "./SiteChrome";

function accountReference(account: ReportAnalysis["report"]["accounts"][number] | undefined): string {
  const suffix = account?.accountNumberMasked.match(/([A-Z0-9]{4})$/i)?.[1];
  if (!suffix || !account) return "";
  return account.type === "CREDIT_CARD" ? ` · card ending ${suffix}` : ` · account ending ${suffix}`;
}

function evidenceFor(action: Action, report: ReportAnalysis["report"]): string {
  const account = report.accounts.find((entry) => entry.id === action.accountId);
  const reference = accountReference(account);
  const date = `Report dated ${report.reportDate}`;
  if (action.type === "PAYDOWN" && account?.creditLimit) {
    const percent = (account.currentBalance / account.creditLimit) * 100;
    return `${date}: ${formatInr(account.currentBalance)} balance of ${formatInr(account.creditLimit)} limit (${formatPct(percent)}${reference}).`;
  }
  if (action.type === "CLEAR_OVERDUE") {
    return `${date}: ${formatInr(Number(action.params.overdueAmount ?? account?.overdueAmount ?? 0))} overdue${account ? ` on ${account.lender}${reference}` : ""}.`;
  }
  if (action.type === "AUTOPAY" && account) {
    const late = [...account.paymentHistory].filter((entry) => entry.dpd > 0).sort((left, right) => right.month.localeCompare(left.month))[0];
    return late
      ? `${date}: ${account.lender}${reference} has a ${late.dpd}-day late mark for ${late.month}.`
      : `${date}: a recent late-payment finding was identified in this report.`;
  }
  if (action.type === "PAUSE_ENQUIRIES") {
    return `${date}: ${Number(action.params.enquiryCount ?? 0)} credit checks were counted in the recent period.`;
  }
  if (action.type === "CLEAR_EMI" && account) {
    return `${date}: ${account.lender} reports a monthly EMI of ${formatInr(Number(action.params.emiAmount ?? account.emiAmount ?? 0))}.`;
  }
  if (action.type === "DISPUTE") return "This step is based on a possible report issue you marked as not recognised.";
  return date;
}

export function ActionPlan({ analysis, actions, onStatusChange, wording, budgetDraft, onBudgetDraftChange, onSaveBudget, budgetSaving, budgetError }: {
  analysis: ReportAnalysis;
  actions: Action[];
  onStatusChange: (id: string, status: Action["status"]) => void;
  wording?: PlanResponse;
  budgetDraft: string;
  onBudgetDraftChange: (value: string) => void;
  onSaveBudget: () => void;
  budgetSaving: boolean;
  budgetError?: string;
}) {
  const items = templatePlan(actions, analysis.report).plan;
  const [expandedId, setExpandedId] = useState<string | undefined>(actions[0]?.id);
  const [interacted, setInteracted] = useState<Record<string, boolean>>({});
  const doneCount = actions.filter((action) => action.status === "done").length;
  return (
    <section id="plan" className="scroll-mt-8">
      <SectionHeading eyebrow="Your plan" title="What to do next" description={items.length ? analysis.report.source === "pdf" ? "A ranked plan built from your report and the optional details you provide." : "A short, ranked list built from the data in this sample report." : "No priority actions were identified from the information provided."} />
      {items.length ? <p className="mb-4 text-sm text-ink-600">{doneCount} of {actions.length} complete</p> : null}
      <form onSubmit={(event) => { event.preventDefault(); onSaveBudget(); }} className="mb-4 rounded-card border border-line bg-white p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <label className="block text-sm font-medium text-ink-900">Monthly amount available for debt reduction (₹)<input type="number" min="0" step="1" inputMode="numeric" value={budgetDraft} onChange={(event) => onBudgetDraftChange(event.target.value)} placeholder="Optional" className="mt-1 min-h-11 w-full rounded-control border border-control px-3 font-normal" /></label>
          <button type="submit" disabled={budgetSaving} className="min-h-11 rounded-control border border-control px-4 text-sm font-medium text-ink-800 hover:bg-surface-soft disabled:opacity-60">{budgetSaving ? "Saving…" : "Update my plan"}</button>
        </div>
        <p className="mt-2 text-xs leading-5 text-ink-600">Optional. Enter an amount that fits your budget; overdue and card payment steps will be scheduled one after another using this monthly limit. Estimates exclude interest and new spending. Leave blank to remove the budget.</p>
        {budgetError ? <p role="alert" className="mt-2 text-sm text-danger">{budgetError}</p> : null}
      </form>
      <div className="space-y-3">
        {items.map((item, index) => {
          const action = actions[index];
          const expanded = expandedId === action.id;
          const done = action.status === "done";
          const aiWording = interacted[action.id] ? undefined : wording?.plan.find((entry) => entry.actionId === action.id);
          const account = analysis.report.accounts.find((entry) => entry.id === action.accountId);
          const repeatedCardLender = action.type === "PAYDOWN" && account?.type === "CREDIT_CARD" && analysis.report.accounts.some((entry) =>
            entry.id !== account.id &&
            entry.status === "ACTIVE" &&
            entry.type === "CREDIT_CARD" &&
            entry.lender.trim().toLowerCase() === account.lender.trim().toLowerCase(),
          );
          const computedSchedule = action.type === "PAYDOWN" && typeof action.params.monthlyPlan === "string";
          const useComputedWording = repeatedCardLender || computedSchedule;
          const title = useComputedWording ? item.title : aiWording?.title ?? item.title;
          const why = useComputedWording ? item.why : aiWording?.why ?? item.why;
          const steps = useComputedWording ? item.steps : aiWording?.steps ?? item.steps;
          const timeframe = useComputedWording ? item.timeframe : aiWording?.timeframe ?? item.timeframe;
          const needsReview = analysis.report.parseWarnings?.some((warning) => warning.toLowerCase().includes("recovered") && warning.toLowerCase().includes("ai"));
          return (
            <article key={action.id} className={`rounded-card border bg-white ${done ? "border-positive" : "border-line"}`}>
              <div className="flex items-start gap-3 p-4 sm:p-5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-soft text-xs font-semibold text-ink-600">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <button type="button" aria-expanded={expanded} onClick={() => { setInteracted((current) => ({ ...current, [action.id]: true })); setExpandedId(expanded ? undefined : action.id); }} className="flex w-full items-start justify-between gap-3 text-left">
                    <span>
                      <span className={`block text-base font-semibold ${done ? "text-positive" : "text-ink-950"}`}>{title}</span>
                      <span className="mt-1 block text-sm text-ink-600">{why}</span>
                    </span>
                    {expanded ? <ChevronUp size={18} className="mt-1 shrink-0 text-ink-500" aria-hidden="true" /> : <ChevronDown size={18} className="mt-1 shrink-0 text-ink-500" aria-hidden="true" />}
                  </button>
                  {expanded ? (
                    <div className="mt-4 border-t border-line pt-4">
                      <p className="mb-3 rounded-control bg-surface-soft px-3 py-2 text-xs leading-5 text-ink-700"><span className="font-semibold">{needsReview ? "Check extracted report details:" : "Based on your report:"}</span>{" "}{evidenceFor(action, analysis.report)}</p>
                      <ol className="space-y-2 pl-5 text-sm leading-6 text-ink-800">
                        {steps.map((step, stepIndex) => <li key={stepIndex} className="list-decimal">{step}</li>)}
                      </ol>
                      <p className="mt-3 text-xs text-ink-600">Timeframe: {timeframe}</p>
                      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                        <span className="text-sm text-ink-800"><EstimateLabel /> score impact: {action.scoreImpact[0]} to {action.scoreImpact[1]} points</span>
                        {action.rupeeImpact ? <span className="text-sm text-ink-800">Estimated interest impact: {formatInr(action.rupeeImpact.interestSavedMin)} to {formatInr(action.rupeeImpact.interestSavedMax)}</span> : null}
                      </div>
                      <button type="button" onClick={() => onStatusChange(action.id, done ? "todo" : "done")} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-control border border-control px-4 text-sm font-medium text-ink-800 hover:bg-surface-soft">
                        {done ? <CheckCircle2 size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}
                        {done ? "Done · Undo" : "Mark as done"}
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => { setInteracted((current) => ({ ...current, [action.id]: true })); setExpandedId(action.id); }} className="mt-3 text-sm font-medium text-brand">See the steps</button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-ink-600">This plan is educational guidance. Score impact is estimated and is not a bureau prediction.</p>
    </section>
  );
}
