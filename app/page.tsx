import Link from "next/link";
import { ArrowRight, Calculator, CheckCircle2, LockKeyhole } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <section className="grid gap-12 py-14 md:grid-cols-[1.1fr_0.9fr] md:items-center md:py-24">
          <div>
            <p className="text-sm font-medium text-brand">A clearer next step for your credit health</p>
            <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-ink-950 sm:text-5xl">
              Improve your credit score. See what it could save.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-ink-600">
              Try a sample profile or upload a report to find the few actions that matter most for your next home loan decision.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/start" className="inline-flex min-h-12 items-center gap-2 rounded-control bg-brand px-5 font-medium text-white hover:bg-brand-dark">
                Try a sample profile <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/start#upload" className="inline-flex min-h-12 items-center rounded-control border border-control px-5 font-medium text-ink-800 hover:bg-surface-soft">
                Upload my report
              </Link>
            </div>
            <p className="mt-4 text-xs text-ink-600">Sample profiles use made-up data. Figures are estimates, not lender quotes.</p>
          </div>
          <div className="rounded-card bg-surface-warm p-5 sm:p-8">
            <div className="mx-auto max-w-md rounded-card border border-line bg-white p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-500">Example profile</p>
                  <p className="mt-1 text-sm text-ink-600">Score · Sample report</p>
                </div>
                <span className="rounded-full bg-attention-soft px-3 py-1 text-xs font-medium text-attention">Needs work</span>
              </div>
              <div className="mt-5 flex items-end justify-between gap-4">
                <strong className="text-5xl font-semibold tabular-nums text-ink-950">662</strong>
                <div className="text-right text-xs text-ink-600">Illustrative<br />rate band</div>
              </div>
              <div className="mt-6 border-t border-line pt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Your next step</p>
                <p className="mt-2 text-lg font-semibold text-ink-950">Bring card use below 30%</p>
                <p className="mt-1 text-sm text-ink-600">A payment plan can make the amount clearer.</p>
                <div className="mt-4 flex items-center gap-2 rounded-control bg-positive-soft px-3 py-3 text-sm font-medium text-positive">
                  <Calculator size={18} aria-hidden="true" /> Estimated loan impact shown in the dashboard
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="grid gap-5 border-y border-line py-8 sm:grid-cols-3">
          {[
            ["01", "Load your report", "Start with a sample or your own report."],
            ["02", "Find what matters", "See the risks and possible errors in plain language."],
            ["03", "Follow a clear plan", "Track next steps and explore estimated loan impact."],
          ].map(([number, title, text]) => (
            <div key={number} className="flex gap-3">
              <span className="mt-0.5 text-xs font-semibold text-brand">{number}</span>
              <div><h2 className="font-semibold text-ink-950">{title}</h2><p className="mt-1 text-sm text-ink-600">{text}</p></div>
            </div>
          ))}
        </section>
        <section className="flex flex-wrap gap-x-8 gap-y-3 py-7 text-sm text-ink-600">
          <span className="inline-flex items-center gap-2"><LockKeyhole size={16} aria-hidden="true" /> Try without personal data</span>
          <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} aria-hidden="true" /> Estimates are labelled</span>
          <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} aria-hidden="true" /> Your lender decides rate changes</span>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
