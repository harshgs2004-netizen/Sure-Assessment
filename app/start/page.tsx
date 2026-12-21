import Link from "next/link";
import { ArrowRight, FileUp, ShieldCheck } from "lucide-react";
import { loadPersonas } from "@/lib/personas";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

const personaCopy: Record<string, { situation: string; lesson: string }> = {
  rohan: { situation: "Score 662, high card use, two missed EMIs", lesson: "See how paying down a card can change the picture." },
  meera: { situation: "Score 790, existing home loan at 8.9%", lesson: "See when asking your bank to review a rate may be worth exploring." },
  arjun: { situation: "Score 705, six recent enquiries", lesson: "See how pausing new applications can help." },
  sana: { situation: "Score 720, possible report errors", lesson: "See how to check and prepare a dispute." },
  vikram: { situation: "Score 610, overdue balance", lesson: "See why overdue amounts come first." },
};

export default function StartPage() {
  const personas = loadPersonas();
  return (
    <div className="min-h-screen bg-surface-soft">
      <SiteHeader />
      <main className="mx-auto max-w-[1200px] px-5 py-10 sm:px-8 sm:py-14">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-brand">Start with a sample profile</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink-950">Choose a situation to explore</h1>
          <p className="mt-3 text-base text-ink-600">These profiles use made-up data, so you can try the dashboard without sharing a report.</p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(personas).map(([id, persona]) => {
            const copy = personaCopy[id];
            return (
              <Link key={id} href={`/dashboard/${id}`} className="group rounded-card border border-line bg-white p-5 transition-colors hover:border-brand hover:bg-brand-soft/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-warm text-sm font-semibold text-ink-800">{persona.profile.name[0]}</div>
                  <span className="rounded-full bg-surface-soft px-3 py-1 text-xs text-ink-600">Score {persona.score}</span>
                </div>
                <h2 className="mt-4 text-xl font-semibold capitalize text-ink-950">{id}</h2>
                <p className="mt-1 text-sm font-medium text-ink-800">{copy.situation}</p>
                <p className="mt-3 min-h-10 text-sm leading-5 text-ink-600">{copy.lesson}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand">Open sample <ArrowRight size={16} aria-hidden="true" /></span>
              </Link>
            );
          })}
        </div>
        <section id="upload" className="mt-10 rounded-card border border-line bg-white p-5 sm:p-7">
          <div className="flex gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"><FileUp size={20} aria-hidden="true" /></div>
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Optional</p>
              <h2 className="mt-1 text-xl font-semibold text-ink-950">Upload a credit report</h2>
              <p className="mt-2 text-sm leading-6 text-ink-600">PDF upload and consent handling are being added after the sample-profile flow. You can explore the full analysis with a sample above.</p>
              <div className="mt-4 inline-flex items-center gap-2 text-xs text-ink-600"><ShieldCheck size={15} aria-hidden="true" /> Personal data is not needed to try a sample.</div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
