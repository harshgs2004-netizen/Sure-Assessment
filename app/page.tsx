import Link from "next/link";
import { ArrowRight, CheckCircle2, LockKeyhole } from "lucide-react";
import { CibilReportGuide } from "@/components/CibilReportGuide";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <section className="grid gap-10 py-10 md:grid-cols-[0.85fr_1.15fr] md:items-center md:py-16">
          <div>
            <p className="text-sm font-medium text-brand">Start with your own credit report</p>
            <h1 className="mt-4 max-w-xl text-4xl font-semibold leading-tight tracking-tight text-ink-950 sm:text-5xl">
              Get your CIBIL report. Understand what to do next.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-ink-600">
              CIBIL provides one free Score and Report each calendar year. Follow the official steps, then upload the PDF here for a report-specific credit health review.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/start#cibil-guide" className="inline-flex min-h-12 items-center gap-2 rounded-control bg-brand px-5 font-medium text-white hover:bg-brand-dark">
                Get the free report steps <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/start#upload" className="inline-flex min-h-12 items-center rounded-control border border-control px-5 font-medium text-ink-800 hover:bg-surface-soft">
                Upload my report
              </Link>
            </div>
          </div>
          <CibilReportGuide compact />
        </section>
        <section className="grid gap-5 border-y border-line py-8 sm:grid-cols-3">
          {[
            ["01", "Get your free CIBIL report", "Use the official CIBIL website and complete its identity check."],
            ["02", "Upload the PDF", "Choose a text-based report PDF to start your review."],
            ["03", "Review your next steps", "See report findings, affordability estimates, and actions to check."],
          ].map(([number, title, text]) => (
            <div key={number} className="flex gap-3">
              <span className="mt-0.5 text-xs font-semibold text-brand">{number}</span>
              <div><h2 className="font-semibold text-ink-950">{title}</h2><p className="mt-1 text-sm text-ink-600">{text}</p></div>
            </div>
          ))}
        </section>
        <section className="flex flex-wrap gap-x-8 gap-y-3 py-7 text-sm text-ink-600">
          <span className="inline-flex items-center gap-2"><LockKeyhole size={16} aria-hidden="true" /> We never ask for CIBIL login details</span>
          <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} aria-hidden="true" /> Report estimates are labelled</span>
          <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} aria-hidden="true" /> Your lender decides rate and eligibility</span>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
