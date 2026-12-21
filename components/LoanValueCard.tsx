import { ChevronDown } from "lucide-react";
import type { FinanceSummary } from "@/lib/analyse";
import type { Report } from "@/lib/schema";
import { formatInr, formatPct } from "@/lib/format";
import { EstimateLabel, SectionHeading } from "./SiteChrome";

export function LoanValueCard({ finance, report }: { finance: FinanceSummary; report: Report }) {
  const scoreValue = finance.scoreValue;
  const loan = report.profile.homeLoan;
  return (
    <section id="score-value" className="scroll-mt-8 rounded-card border border-line bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeading eyebrow="Score value" title="What your score could be worth" description="An example of how an illustrative score band may affect a home loan payment." />
        <EstimateLabel>Estimated</EstimateLabel>
      </div>
      {!loan ? (
        <div className="rounded-control bg-surface-soft p-4 text-sm text-ink-600">Add your planned or existing home loan amount and tenure to see the rupee impact. Your current illustrative rate band is <strong className="text-ink-950">{scoreValue?.currentBand.label ?? "not available"}</strong>.</div>
      ) : !scoreValue ? (
        <div className="rounded-control bg-surface-soft p-4 text-sm text-ink-600">The score is not available, so an illustrative rate band cannot be shown. Loan inputs are present, but no rate estimate is available.</div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <BandPanel title="Current illustrative band" label={scoreValue.currentBand.label} rate={scoreValue.currentBand.ratePct} emi={scoreValue.current?.emi} interest={scoreValue.current?.totalInterest} />
            {scoreValue.nextBand && scoreValue.next ? (
              <BandPanel title="Next illustrative band" label={scoreValue.nextBand.label} rate={scoreValue.nextBand.ratePct} emi={scoreValue.next.emi} interest={scoreValue.next.totalInterest} highlighted />
            ) : <div className="rounded-card bg-positive-soft p-5 text-sm text-positive">Your score is in the highest illustrative band shown.</div>}
          </div>
          {scoreValue.next ? <p className="mt-4 text-sm font-medium text-ink-800">Moving into the next illustrative band could reduce estimated interest by {formatInr(Math.max(0, scoreValue.next.interestDiff))} over the selected tenure, or about {formatInr(Math.max(0, scoreValue.next.emiDiff))} per month.</p> : null}
          <p className="mt-4 text-xs text-ink-600">Illustrative rate bands. Actual lender pricing varies. EMI and interest use {formatInr(loan.amount)} over {loan.tenureMonths} months.</p>
          <details className="mt-4 border-t border-line pt-4 text-sm text-ink-600">
            <summary className="inline-flex cursor-pointer list-none items-center gap-2 font-medium text-ink-800">How is this estimated? <ChevronDown size={16} aria-hidden="true" /></summary>
            <p className="mt-3 leading-6">The displayed EMI uses a standard monthly repayment formula and the illustrative rate for each score band. The rate bands are examples, not lender quotes or an exact score prediction.</p>
          </details>
        </>
      )}
    </section>
  );
}

function BandPanel({ title, label, rate, emi, interest, highlighted = false }: { title: string; label: string; rate: number; emi?: number; interest?: number; highlighted?: boolean }) {
  return (
    <div className={`rounded-card border p-5 ${highlighted ? "border-brand bg-brand-soft/40" : "border-line bg-surface-soft"}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{title}</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div><p className="text-lg font-semibold text-ink-950">{label}</p><p className="mt-1 text-sm text-ink-600">{formatPct(rate, 2)} annual rate</p></div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
        <div><p className="text-xs text-ink-600">EMI per month</p><p className="mt-1 font-semibold tabular-nums text-ink-950">{emi === undefined ? "—" : formatInr(emi)}</p></div>
        <div><p className="text-xs text-ink-600">Total interest</p><p className="mt-1 font-semibold tabular-nums text-ink-950">{interest === undefined ? "—" : formatInr(interest)}</p></div>
      </div>
    </div>
  );
}
