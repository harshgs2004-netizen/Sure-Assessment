import { CheckCircle2, Circle } from "lucide-react";
import type { Action, Finding } from "@/lib/schema";
import { SectionHeading } from "./SiteChrome";

export function ProgressSummary({ actions, findings, responses }: {
  actions: Action[];
  findings: Finding[];
  responses: Record<string, Finding["userResponse"]>;
}) {
  const completed = actions.filter((action) => action.status === "done");
  const resolved = findings.filter((finding) => finding.confidence === "possible" && responses[finding.id] && responses[finding.id] !== "unsure");
  const progress = actions.length === 0 ? 0 : Math.round((completed.length / actions.length) * 100);
  return (
    <section id="progress" className="scroll-mt-8 rounded-card border border-line bg-white p-5 sm:p-7">
      <SectionHeading eyebrow="Your checklist" title="Progress" description="A simple record of the steps you have marked complete." />
      {completed.length === 0 && resolved.length === 0 ? (
        <p className="rounded-control bg-surface-soft p-4 text-sm text-ink-600">Complete your first step or review a possible error to see progress here.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><span className="font-medium text-ink-800">{completed.length} of {actions.length} actions complete</span><span className="tabular-nums text-ink-600">{progress}%</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-soft" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Actions completed"><div className="h-full rounded-full bg-positive" style={{ width: `${progress}%` }} /></div>
          {completed.length ? <ul className="mt-4 space-y-2 text-sm text-ink-800">{completed.map((action) => <li key={action.id} className="flex items-center gap-2"><CheckCircle2 size={16} className="text-positive" aria-hidden="true" /> {action.type.replaceAll("_", " ")}</li>)}</ul> : null}
          {resolved.length ? <p className="mt-3 text-sm text-ink-600">{resolved.length} possible report item{resolved.length === 1 ? "" : "s"} reviewed.</p> : null}
        </>
      )}
    </section>
  );
}
