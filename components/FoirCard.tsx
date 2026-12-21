import { formatInr, formatPct } from "@/lib/format";
import type { FinanceSummary } from "@/lib/analyse";
import type { Report } from "@/lib/schema";
import { bandFor } from "@/lib/finance/rateBands";
import { clearingGain } from "@/lib/finance/foir";
import { EstimateLabel, SectionHeading } from "./SiteChrome";

const statusStyle = {
  comfortable: "bg-positive-soft text-positive",
  tight: "bg-attention-soft text-attention",
  over_cap: "bg-danger-soft text-danger",
};

export function FoirCard({ finance, report }: { finance: FinanceSummary; report: Report }) {
  const income = report.profile.monthlyNetIncome;
  const score = report.score;
  const rate = score === null ? 8.75 : bandFor(score).ratePct;
  const tenure = report.profile.homeLoan?.tenureMonths;
  const loanAccounts = report.accounts.filter((account) => account.status === "ACTIVE" && account.type !== "CREDIT_CARD" && (account.emiAmount ?? 0) > 0);
  return (
    <section id="foir" className="scroll-mt-8 rounded-card border border-line bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3"><SectionHeading eyebrow="Borrowing capacity" title="Eligibility and monthly obligations" description="FOIR compares monthly obligations with net income. Lenders may use different limits." /><EstimateLabel /></div>
      {income === undefined ? (
        <div className="rounded-control bg-surface-soft p-4 text-sm text-ink-600">Add your monthly income to see an estimated FOIR and borrowing capacity.</div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Net monthly income" value={formatInr(income)} />
            <Metric label="Monthly obligations" value={formatInr(finance.obligations?.total ?? 0)} />
            <Metric label="Remaining EMI capacity" value={formatInr(finance.capacity ?? 0)} />
            <Metric label="Estimated eligible loan" value={finance.eligibleLoan === null ? "Add loan tenure" : formatInr(finance.eligibleLoan)} />
          </div>
          {finance.obligations?.additionalMonthlyEmis ? <p className="mt-3 text-xs text-ink-600">Includes {formatInr(finance.obligations.additionalMonthlyEmis)} in other monthly EMIs you entered.</p> : null}
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-control bg-surface-soft p-4">
            <span className={`rounded-full px-3 py-1 text-sm font-medium ${finance.foirStatus ? statusStyle[finance.foirStatus] : "bg-surface-soft text-ink-600"}`}>{finance.foirStatus === "over_cap" ? "Over the cap" : finance.foirStatus === "tight" ? "Tight" : finance.foirStatus === "comfortable" ? "Comfortable" : "Not available"}</span>
            <span className="text-sm text-ink-800">FOIR: {finance.foir === null ? "Not available" : formatPct(finance.foir * 100)} · planning cap {report.profile.foirCapPct ?? 50}%</span>
            <span className="text-xs text-ink-600">Includes loan EMIs and estimated 5% card minimum dues.</span>
          </div>
          {loanAccounts.length ? (
            <div className="mt-5">
              <h3 className="mb-2 text-sm font-semibold text-ink-950">Existing loan payments</h3>
              <ul className="divide-y divide-line rounded-card border border-line">
                {loanAccounts.map((account) => {
                  const gain = tenure ? clearingGain(account.emiAmount ?? 0, rate, tenure) : null;
                  return <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"><span className="text-ink-800">{account.lender} · {formatInr(account.emiAmount ?? 0)} per month</span><span className="text-ink-600">{gain === null ? "Add a loan tenure to estimate eligibility gain." : `Clearing this EMI could add about ${formatInr(gain)} of estimated eligibility.`}</span></li>;
                })}
              </ul>
            </div>
          ) : null}
        </>
      )}
      <p className="mt-4 text-xs text-ink-600">Eligibility is estimated from the details provided and is not a lender approval.</p>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-card border border-line bg-surface-soft p-4"><p className="text-xs text-ink-600">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums text-ink-950">{value}</p></div>;
}
