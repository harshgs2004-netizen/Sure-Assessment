import type { FinanceSummary } from "@/lib/analyse";
import type { Report } from "@/lib/schema";
import { formatInr, formatPct } from "@/lib/format";
import { MessageSquareText } from "lucide-react";
import { EstimateLabel } from "./SiteChrome";

export function RepriceCard({ finance, report, relevant, onDraft }: { finance: FinanceSummary; report: Report; relevant: boolean; onDraft?: () => void }) {
  const opportunity = finance.reprice;
  const loan = report.profile.homeLoan;
  if (!relevant || !opportunity || loan?.currentRatePct === undefined) return null;
  return (
    <section id="reprice" className="scroll-mt-8 rounded-card border border-brand bg-brand-soft/40 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex gap-3">
          <MessageSquareText size={21} className="mt-1 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">Potential, estimated</p>
            <h2 className="mt-1 text-xl font-semibold text-ink-950">Your current rate may be above the illustrative rate for your score band.</h2>
            <p className="mt-2 text-sm text-ink-600">Current {formatPct(loan.currentRatePct, 2)} · illustrative band {formatPct(opportunity.bandRatePct, 2)}</p>
          </div>
        </div>
        <EstimateLabel>Potential, estimated</EstimateLabel>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-control bg-white/80 p-4"><p className="text-xs text-ink-600">Estimated monthly difference</p><p className="mt-1 text-xl font-semibold tabular-nums text-ink-950">{formatInr(Math.max(0, opportunity.emiDiff))} per month</p></div>
        <div className="rounded-control bg-white/80 p-4"><p className="text-xs text-ink-600">Estimated remaining interest difference</p><p className="mt-1 text-xl font-semibold tabular-nums text-ink-950">{formatInr(Math.max(0, opportunity.interestDiff))}</p></div>
      </div>
      <p className="mt-4 text-sm text-ink-800">Your lender decides whether to change the rate. This is not a promise.</p>
      <button type="button" onClick={onDraft} className="mt-4 min-h-11 rounded-control bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong">Draft a message to my lender</button>
    </section>
  );
}
