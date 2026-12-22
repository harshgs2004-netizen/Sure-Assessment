import Link from "next/link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";

const CIBIL_FREE_REPORT_URL = "https://www.cibil.com/freecibilscore";
const CIBIL_FAQ_URL = "https://www.cibil.com/faq/free-cibil-score-and-report";
const CIBIL_REPORT_FLOW_IMAGE = "https://www.cibil.com/adobe/dynamicmedia/deliver/dm-aid--f2243602-e9bc-4aca-8aea-1c4e4f51094c/facr608.jpg?preferwebp=true&quality=75";
const CIBIL_REPORT_BANNER_IMAGE = "https://www.cibil.com/content/dam/cibil/consumer/facr/banner-image.png";

export function CibilReportGuide({ compact = false }: { compact?: boolean }) {
  return (
    <section id="cibil-guide" className={compact ? "rounded-card border border-line bg-white p-4 sm:p-5" : "rounded-card border border-line bg-white p-5 sm:p-8"}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Official CIBIL process</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink-950">Get your free CIBIL Score and Report</h2>
          <p className="mt-2 text-sm leading-6 text-ink-600">CIBIL offers one free Score and Report per calendar year. Start on CIBIL’s website, create or sign in to your account, and complete identity verification there.</p>
        </div>
        <a href={CIBIL_FREE_REPORT_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
          Open CIBIL <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>

      <div className={`mt-6 grid gap-4 ${compact ? "sm:grid-cols-1" : "lg:grid-cols-[1.1fr_0.9fr]"}`}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <figure className="overflow-hidden rounded-card border border-line bg-surface-soft">
            <img src={CIBIL_REPORT_FLOW_IMAGE} alt="TransUnion CIBIL’s published four-step flow: create an account, enter personal details, verify identity, and access the CIBIL Score and Report." className="h-auto w-full object-contain" loading="lazy" />
            <figcaption className="px-3 py-2 text-xs text-ink-600">CIBIL’s published account and verification flow.</figcaption>
          </figure>
          {!compact ? <figure className="overflow-hidden rounded-card border border-line bg-surface-soft sm:col-span-2 lg:col-span-1">
            <img src={CIBIL_REPORT_BANNER_IMAGE} alt="CIBIL’s official reminder to check a free CIBIL Score before looking for a loan." className="mx-auto max-h-64 w-full object-contain" loading="lazy" />
            <figcaption className="px-3 py-2 text-xs text-ink-600">Official CIBIL consumer education image.</figcaption>
          </figure> : null}
        </div>

        <div>
          <h3 className="text-lg font-semibold text-ink-950">Steps to get your report</h3>
          <ol className="mt-3 space-y-3">
            {[
              ["Go to CIBIL", "Open the free CIBIL Score and Report page using the button above."],
              ["Create an account or log in", "New users create a myCIBIL account. Existing users can sign in."],
              ["Enter your details", "Follow CIBIL’s form and provide the details it requests to match your credit file."],
              ["Verify your identity", "Complete CIBIL’s identity check. If verification fails, contact CIBIL support."],
              ["Open the free report", "Existing users can choose My Account → Get your Free Report. New users follow the on-screen enrollment steps."],
            ].map(([title, description], index) => (
              <li key={title} className="flex gap-3 rounded-control bg-surface-soft p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">{index + 1}</span>
                <div><p className="text-sm font-semibold text-ink-950">{title}</p><p className="mt-1 text-sm leading-5 text-ink-600">{description}</p></div>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex gap-2 rounded-control border border-line p-3 text-xs leading-5 text-ink-600">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-positive" aria-hidden="true" />
            <p>Only enter identity or account details on CIBIL’s official site. If the free-report link is missing, you may have already used this year’s free report or have an active paid plan. See CIBIL’s <a className="font-semibold text-brand underline" href={CIBIL_FAQ_URL} target="_blank" rel="noreferrer">official FAQ</a>.</p>
          </div>
        </div>
      </div>
      {compact ? <p className="mt-4 text-sm"><Link href="/start#cibil-guide" className="font-semibold text-brand underline">View the full step-by-step guide</Link></p> : null}
      <p className="mt-4 text-[11px] leading-4 text-ink-500">Images and instructions are from TransUnion CIBIL’s public website and may change as CIBIL updates its process.</p>
    </section>
  );
}
