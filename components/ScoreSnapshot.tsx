import { Calculator, CircleCheck, Flag, TriangleAlert } from "lucide-react";
import { formatInr, formatPct, formatDate } from "@/lib/format";
import { templatePlan } from "@/lib/actions/template";
import type { ReportAnalysis } from "@/lib/analyse";
import { EstimateLabel } from "./SiteChrome";

export function ScoreSnapshot({ analysis }: { analysis: ReportAnalysis }) {
  const { report, actions } = analysis;
  const bestStep = templatePlan(actions, report).plan[0];
  const score = report.score;
  const statusLabel = score === null ? "Score not available" : score >= 750 ? "Good" : score >= 650 ? "Needs work" : "Needs attention";
  const StatusIcon = statusLabel === "Good" ? CircleCheck : score !== null && score < 650 ? TriangleAlert : Flag;
  return (
    <section id="snapshot" className="scroll-mt-8">
      <div className="mb-4">
        <p className="text-sm text-ink-600">{report.profile.name} · {report.bureau} · {formatDate(report.reportDate)}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink-950">Your credit health</h1>
      </div>
      <div className="grid gap-0 overflow-hidden rounded-card border border-line bg-white md:grid-cols-[0.8fr_1.2fr]">
        <div className="p-5 sm:p-7">
          <p className="text-sm font-medium text-ink-600">Reported score</p>
          {score === null ? (
            <p className="mt-3 text-2xl font-semibold text-ink-950">Score not available</p>
          ) : (
            <p className="mt-2 text-5xl font-semibold tabular-nums tracking-tight text-ink-950">{score}</p>
          )}
          <p className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-ink-800"><StatusIcon size={17} aria-hidden="true" /> {statusLabel}</p>
        </div>
        <div className="border-t border-line bg-surface-soft p-5 md:border-l md:border-t-0 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-ink-600">Your best next step</p>
            <EstimateLabel>Estimated</EstimateLabel>
          </div>
          {bestStep ? (
            <>
              <h2 className="mt-2 text-xl font-semibold text-ink-950">{bestStep.title}</h2>
              <p className="mt-2 text-sm text-ink-600">{bestStep.why}</p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-800">
                <span className="inline-flex items-center gap-2"><Calculator size={16} aria-hidden="true" /> Estimated impact: {actions[0].scoreImpact[0]} to {actions[0].scoreImpact[1]} points</span>
                {actions[0].rupeeImpact ? <span>Potential estimated interest: {formatInr(actions[0].rupeeImpact.interestSavedMin)} to {formatInr(actions[0].rupeeImpact.interestSavedMax)}</span> : null}
              </div>
              <a href="#plan" className="mt-5 inline-flex min-h-11 items-center rounded-control bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark">See the steps</a>
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-600">No priority actions were identified from the information provided.</p>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-600">Score impact is estimated. This is not a bureau score prediction.</p>
    </section>
  );
}
