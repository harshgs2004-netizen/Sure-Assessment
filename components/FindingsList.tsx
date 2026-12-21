"use client";

import { useState } from "react";
import { CircleHelp, Flag, TriangleAlert } from "lucide-react";
import type { Finding } from "@/lib/schema";
import type { SuspectedIssues } from "@/lib/ai/validate";
import { formatInr } from "@/lib/format";
import { SectionHeading } from "./SiteChrome";

const severityLabel: Record<Finding["severity"], string> = {
  critical: "Fix first",
  high: "Needs attention",
  medium: "Worth fixing",
  low: "Worth a look",
  info: "Good to know",
};

const statusClass: Record<Finding["severity"], string> = {
  critical: "bg-danger-soft text-danger",
  high: "bg-attention-soft text-attention",
  medium: "bg-attention-soft text-attention",
  low: "bg-surface-soft text-ink-600",
  info: "bg-surface-soft text-ink-600",
};

export function FindingsList({ findings, responses, onResponse, suspectedIssues = [], onStartDispute }: {
  findings: Finding[];
  responses: Record<string, Finding["userResponse"]>;
  onResponse: (findingId: string, response: Finding["userResponse"]) => void;
  suspectedIssues?: SuspectedIssues["suspected_issues"];
  onStartDispute?: (finding: Finding) => void;
}) {
  const possible = findings.filter((finding) => finding.confidence === "possible");
  const certain = findings.filter((finding) => finding.confidence === "certain");
  return (
    <section id="findings" className="scroll-mt-8">
      <SectionHeading eyebrow="Report review" title="What we found" description="Each item is tied to a value in the report. Possible errors are questions for you to check." />
      {possible.length === 0 && certain.length === 0 ? (
        <div className="rounded-card border border-positive bg-positive-soft p-5 text-sm text-positive">No issues were found by these checks. Keep reviewing your report and paying accounts on time.</div>
      ) : null}
      {possible.length ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-ink-950">Please confirm</h3>
          {possible.map((finding) => <FindingCard key={finding.id} finding={finding} aiIssue={suspectedIssues.find((issue) => issue.findingId === finding.id)} response={responses[finding.id] ?? finding.userResponse} onResponse={onResponse} onStartDispute={onStartDispute} />)}
        </div>
      ) : null}
      {certain.length ? (
        <div className={`${possible.length ? "mt-7" : ""} space-y-3`}>
          <h3 className="text-sm font-semibold text-ink-950">What we found</h3>
          {certain.map((finding) => <FindingCard key={finding.id} finding={finding} onResponse={onResponse} />)}
        </div>
      ) : null}
    </section>
  );
}

function evidenceLine(evidence: Finding["evidence"]): string {
  if (typeof evidence.utilisationPct === "number") {
    const balance = typeof evidence.balance === "number" ? formatInr(evidence.balance) : "—";
    const limit = typeof evidence.limit === "number" ? formatInr(evidence.limit) : "—";
    return `${balance} used of ${limit} (${evidence.utilisationPct}%)`;
  }
  if (typeof evidence.overdueAmount === "number") return `${formatInr(evidence.overdueAmount)} overdue`;
  if (typeof evidence.balance === "number") return `Reported balance: ${formatInr(evidence.balance)}`;
  if (typeof evidence.enquiryCount === "number") return `${evidence.enquiryCount} enquiries in the last six months`;
  if (typeof evidence.maxDpd === "number") return `Longest late mark: ${evidence.maxDpd} days past due`;
  if (typeof evidence.foirPct === "number") return `Monthly obligations are ${evidence.foirPct}% of net income`;
  return Object.entries(evidence).map(([key, value]) => `${key}: ${String(value)}`).join(" · ");
}

function FindingCard({ finding, aiIssue, response, onResponse, onStartDispute }: {
  finding: Finding;
  aiIssue?: SuspectedIssues["suspected_issues"][number];
  response?: Finding["userResponse"];
  onResponse: (findingId: string, response: Finding["userResponse"]) => void;
  onStartDispute?: (finding: Finding) => void;
}) {
  const [whyOpen, setWhyOpen] = useState(false);
  const isPossible = finding.confidence === "possible";
  const Icon = isPossible ? CircleHelp : finding.severity === "critical" ? TriangleAlert : Flag;
  return (
    <article className="rounded-card border border-line bg-white p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Icon size={18} className="mt-0.5 shrink-0 text-ink-600" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${isPossible ? "bg-brand-soft text-brand" : statusClass[finding.severity]}`}>
            {isPossible ? "Please confirm" : severityLabel[finding.severity]}
          </span>
          <h4 className="mt-2 font-semibold text-ink-950">{finding.title}</h4>
          <p className="mt-1 text-sm text-ink-600">{evidenceLine(finding.evidence)}</p>
          <button type="button" onClick={() => setWhyOpen(!whyOpen)} aria-expanded={whyOpen} className="mt-2 min-h-9 text-sm font-medium text-brand">Why it matters {whyOpen ? "−" : "+"}</button>
          {whyOpen ? <p className="mb-2 max-w-2xl text-sm leading-6 text-ink-600">{aiIssue?.reason ?? "This finding comes from the account or report values shown above. Review the details with your lender or bureau if something does not look right."}</p> : null}
          {isPossible ? (
            <div className="mt-3 border-t border-line pt-3">
              <p className="text-sm font-medium text-ink-800">{aiIssue?.questionForUser ?? "Do you recognise this account information?"}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <ResponseButton label="Yes, it is mine" selected={response === "recognised"} onClick={() => onResponse(finding.id, "recognised")} />
                <ResponseButton label="No, something is wrong" selected={response === "not_recognised"} onClick={() => onResponse(finding.id, "not_recognised")} />
                <ResponseButton label="I am not sure" selected={response === "unsure"} onClick={() => onResponse(finding.id, "unsure")} />
              </div>
              {response === "not_recognised" ? <p className="mt-3 text-sm text-attention">You marked this as incorrect. Check with the lender or bureau before preparing a dispute.</p> : null}
              {response === "not_recognised" && onStartDispute ? <button type="button" onClick={() => onStartDispute(finding)} className="mt-2 min-h-10 rounded-control bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong">Start dispute draft</button> : null}
              {response === "recognised" ? <p className="mt-3 text-sm text-ink-600">Marked as recognised. No dispute action is needed for this item.</p> : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function ResponseButton({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className={`min-h-10 rounded-control border px-3 text-sm ${selected ? "border-brand bg-brand-soft font-medium text-brand" : "border-control text-ink-800 hover:bg-surface-soft"}`}>{label}</button>;
}
