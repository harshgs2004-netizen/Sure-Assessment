"use client";

import { useMemo, useState } from "react";
import { Calculator, RotateCcw } from "lucide-react";
import type { Report } from "@/lib/schema";
import { formatInr, formatPct } from "@/lib/format";
import { simulatePayment } from "@/lib/actions/simulate";
import { EstimateLabel, SectionHeading } from "./SiteChrome";

export function Simulator({ report }: { report: Report }) {
  const cards = report.accounts.filter((account) => account.status === "ACTIVE" && account.type === "CREDIT_CARD");
  const [selectedId, setSelectedId] = useState(cards[0]?.id ?? "");
  const account = cards.find((item) => item.id === selectedId) ?? cards[0];
  const overallBalance = cards.reduce((sum, card) => sum + card.currentBalance, 0);
  const overallLimit = cards.reduce((sum, card) => sum + (card.creditLimit ?? 0), 0);
  const overallUtilisation = overallLimit > 0 ? (overallBalance / overallLimit) * 100 : null;
  const [payment, setPayment] = useState(0);
  const output = useMemo(() => account ? simulatePayment(report, account.id, payment) : null, [account, payment, report]);

  return (
    <section id="simulator" className="scroll-mt-8 rounded-card border border-line bg-white p-5 sm:p-7">
      <SectionHeading eyebrow="Try a payment" title="What if I pay this much?" description="Move the slider to explore a card paydown. The calculation runs in this browser." />
      {!account ? (
        <div className="rounded-control bg-surface-soft p-4 text-sm text-ink-600">No card accounts found in this report. The simulator needs an active card and a reported limit.</div>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-[1fr_1.2fr]">
            <div>
              <label htmlFor="simulator-card" className="mb-2 block text-sm font-medium text-ink-800">Choose a card</label>
              <select id="simulator-card" value={account.id} onChange={(event) => { setSelectedId(event.target.value); setPayment(0); }} className="min-h-11 w-full rounded-control border border-control bg-white px-3 text-ink-950">
                {cards.map((card) => <option key={card.id} value={card.id}>{card.lender} · {card.accountNumberMasked}</option>)}
              </select>
              <div className="mt-5 flex items-center justify-between gap-3">
                <label htmlFor="simulator-payment" className="text-sm font-medium text-ink-800">Payment amount</label>
                <input id="simulator-payment" type="number" min={0} max={account.currentBalance} value={payment} onChange={(event) => setPayment(Math.min(account.currentBalance, Math.max(0, Number(event.target.value))))} className="min-h-11 w-36 rounded-control border border-control px-3 text-right tabular-nums text-ink-950" />
              </div>
              <input aria-label="Payment amount slider" type="range" min={0} max={account.currentBalance} step={Math.max(1, Math.round(account.currentBalance / 100))} value={Math.min(payment, account.currentBalance)} onChange={(event) => setPayment(Number(event.target.value))} className="mt-4 h-3 w-full cursor-pointer accent-brand" />
              <div className="mt-1 flex justify-between text-xs text-ink-600"><span>₹0</span><span>Maximum is {formatInr(account.currentBalance)}</span></div>
              <button type="button" onClick={() => setPayment(0)} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-control border border-control px-3 text-sm text-ink-800 hover:bg-surface-soft"><RotateCcw size={15} aria-hidden="true" /> Reset</button>
            </div>
            <div aria-live="polite" className="rounded-card bg-surface-soft p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-ink-950">Estimated before and after</h3><EstimateLabel />
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[340px] text-left text-sm">
                  <thead><tr className="border-b border-line text-xs text-ink-600"><th className="pb-2 pr-3 font-medium">Measure</th><th className="pb-2 pr-3 font-medium">Before</th><th className="pb-2 font-medium">After</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    <tr><th className="py-3 pr-3 font-medium text-ink-800">Balance</th><td className="py-3 pr-3 tabular-nums">{formatInr(account.currentBalance)}</td><td className="py-3 tabular-nums">{formatInr(output?.newBalance ?? account.currentBalance)}</td></tr>
                    <tr><th className="py-3 pr-3 font-medium text-ink-800">Card use</th><td className="py-3 pr-3">{account.creditLimit ? formatPct((account.currentBalance / account.creditLimit) * 100) : "Not available"}</td><td className="py-3">{output?.newUtilisationCard === null ? "Not available" : formatPct(output?.newUtilisationCard ?? 0)}</td></tr>
                    <tr><th className="py-3 pr-3 font-medium text-ink-800">Combined card use</th><td className="py-3 pr-3">{overallUtilisation === null ? "Not available" : formatPct(overallUtilisation)}</td><td className="py-3">{output?.newUtilisationOverall === null ? "Not available" : formatPct(output?.newUtilisationOverall ?? 0)}</td></tr>
                    <tr><th className="py-3 pr-3 font-medium text-ink-800">Score impact</th><td className="py-3 pr-3">—</td><td className="py-3">{output?.scoreImpact[0]} to {output?.scoreImpact[1]} points, estimated</td></tr>
                    <tr><th className="py-3 pr-3 font-medium text-ink-800">Illustrative band</th><td className="py-3 pr-3">{output?.band?.before.label ?? "Not available"}</td><td className="py-3">{output?.band?.afterMin.label ?? "Not available"}{output?.band && output.band.afterMin.label !== output.band.afterMax.label ? ` to ${output.band.afterMax.label}` : ""}</td></tr>
                    {report.profile.homeLoan && output?.rate ? <tr><th className="py-3 pr-3 font-medium text-ink-800">Estimated interest change</th><td className="py-3 pr-3">—</td><td className="py-3">{formatInr(Math.max(0, output.rate.min.interestDiff))} to {formatInr(Math.max(0, output.rate.max.interestDiff))}</td></tr> : null}
                  </tbody>
                </table>
              </div>
              {report.profile.homeLoan ? <p className="mt-3 text-xs text-ink-600"><Calculator size={13} className="mr-1 inline" aria-hidden="true" />Estimated EMI difference: {formatInr(Math.max(0, output?.rate?.min.emiDiff ?? 0))} to {formatInr(Math.max(0, output?.rate?.max.emiDiff ?? 0))} per month.</p> : <p className="mt-3 text-xs text-ink-600">Add home loan amount and tenure to see estimated EMI and interest differences.</p>}
            </div>
          </div>
          <p className="mt-4 text-xs text-ink-600">Estimates only. Bureau and lender models are not public.</p>
        </>
      )}
    </section>
  );
}
