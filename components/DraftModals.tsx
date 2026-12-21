"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Finding, Report } from "@/lib/schema";
import type { LetterDraft } from "@/lib/ai/drafts";

export function DisputeModal({ report, finding, reportId, onClose, onMarkedSent }: {
  report: Report;
  finding: Finding;
  reportId: string;
  onClose: () => void;
  onMarkedSent?: (actionId: string) => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [step, setStep] = useState<"confirm" | "evidence">("confirm");
  const [incorrect, setIncorrect] = useState("");
  const [correct, setCorrect] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [draft, setDraft] = useState<LetterDraft>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sentOn, setSentOn] = useState("");
  const account = finding.accountId ? report.accounts.find((item) => item.id === finding.accountId) : undefined;

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/dispute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, findingId: finding.id, confirmed, userEvidence: { incorrect, correct, date: date || undefined, notes: notes || undefined } }),
      });
      const result = await response.json() as LetterDraft & { error?: { message: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "The dispute draft could not be prepared.");
      setDraft(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The dispute draft could not be prepared.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ModalFrame title="Prepare a dispute draft" onClose={onClose}>
      <p className="mb-4 text-sm text-ink-600">This letter is a draft for you to review. The bureau or lender makes the decision.</p>
      <div className="mb-5 rounded-control bg-surface-soft p-3 text-sm"><span className="font-medium">Finding:</span> {finding.title}{account ? <><br /><span className="font-medium">Account:</span> {account.lender} · {account.accountNumberMasked}</> : null}</div>
      {!confirmed ? (
        <div className="space-y-4">
          <label className="flex items-start gap-3 text-sm text-ink-800"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1" />I checked this finding and confirm that something may be wrong. I want to prepare a letter for review.</label>
          <button type="button" disabled={!confirmed} onClick={() => setStep("evidence")} className="min-h-11 rounded-control bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">Continue to evidence</button>
        </div>
      ) : null}
      {step === "evidence" && !draft ? (
        <form onSubmit={createDraft} className="space-y-4">
          <label className="block text-sm font-medium">What appears incorrect?
            <textarea required value={incorrect} onChange={(event) => setIncorrect(event.target.value)} maxLength={1000} rows={3} className="mt-1 w-full rounded-control border border-control p-3 font-normal" placeholder="Describe the entry you want reviewed." />
          </label>
          <label className="block text-sm font-medium">What should the report show?
            <textarea required value={correct} onChange={(event) => setCorrect(event.target.value)} maxLength={1000} rows={3} className="mt-1 w-full rounded-control border border-control p-3 font-normal" placeholder="Enter the correct information, if known." />
          </label>
          <label className="block text-sm font-medium">Relevant date (optional)
            <input value={date} onChange={(event) => setDate(event.target.value)} maxLength={100} className="mt-1 min-h-11 w-full rounded-control border border-control px-3 font-normal" placeholder="[DATE]" />
          </label>
          <label className="block text-sm font-medium">Notes about supporting documents (optional)
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1200} rows={2} className="mt-1 w-full rounded-control border border-control p-3 font-normal" />
          </label>
          <p className="text-xs leading-5 text-ink-500">Do not enter full account numbers, ID numbers, addresses, phone numbers, or email addresses. The lender reference is added in masked form.</p>
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          <button type="submit" disabled={loading} className="min-h-11 rounded-control bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">{loading ? "Preparing draft…" : "Prepare letter"}</button>
        </form>
      ) : null}
      {draft ? <DraftEditor draft={draft} title="Dispute letter" sent={Boolean(sentOn)} sentOn={sentOn} onSent={() => { const date = new Date().toLocaleDateString(); setSentOn(date); onMarkedSent?.(`DISPUTE-${finding.id}`); }} /> : null}
      <p className="mt-5 border-t border-line pt-3 text-xs leading-5 text-ink-500">Review every detail and attach any evidence yourself. This draft is not legal advice and does not guarantee a correction.</p>
    </ModalFrame>
  );
}

export function RepriceModal({ report, reportId, onClose }: { report: Report; reportId: string; onClose: () => void }) {
  const [draft, setDraft] = useState<LetterDraft>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const loan = report.profile.homeLoan;
  const loanAccount = report.accounts.find((item) => item.type === "HOME_LOAN");

  async function createDraft() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/reprice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId }),
      });
      const result = await response.json() as LetterDraft & { error?: { message: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "The message could not be prepared.");
      setDraft(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The message could not be prepared.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ModalFrame title="Review a rate request" onClose={onClose}>
      <p className="mb-4 text-sm text-ink-600">Check these facts before preparing your message.</p>
      <dl className="mb-5 grid gap-2 rounded-control bg-surface-soft p-4 text-sm sm:grid-cols-2">
        <Fact label="Lender" value={loan?.lender ?? loanAccount?.lender ?? "[LENDER NAME]"} />
        <Fact label="Loan reference" value={loanAccount?.accountNumberMasked ?? "[LOAN REFERENCE]"} />
        <Fact label="Current rate" value={loan?.currentRatePct === undefined ? "[CURRENT RATE]" : `${loan.currentRatePct}%`} />
        <Fact label="Credit score" value={report.score === null ? "[SCORE]" : String(report.score)} />
        <Fact label="Report date" value={report.reportDate} />
      </dl>
      {!draft ? <>
        {error ? <p role="alert" className="mb-3 text-sm text-danger">{error}</p> : null}
        <button type="button" disabled={loading} onClick={createDraft} className="min-h-11 rounded-control bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">{loading ? "Preparing message…" : "Draft a message to my lender"}</button>
      </> : <DraftEditor draft={draft} title="Rate review message" />}
      <p className="mt-5 border-t border-line pt-3 text-xs leading-5 text-ink-500">The decision rests with your lender. This draft does not guarantee a lower rate.</p>
    </ModalFrame>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-ink-500">{label}</dt><dd className="font-medium text-ink-900">{value}</dd></div>;
}

function DraftEditor({ draft, title, sent, sentOn, onSent }: { draft: LetterDraft; title: string; sent?: boolean; sentOn?: string; onSent?: () => void }) {
  const [text, setText] = useState(draft.text);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  async function copy() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopyError(true);
    }
  }
  return (
    <div>
      <div id="draft-print-content" className="print-draft">
        <h3 className="mb-2 text-lg font-semibold">{title}</h3>
        {draft.placeholders.length ? <p className="mb-2 text-xs text-attention">Fill in: {draft.placeholders.map((item) => `[${item}]`).join(", ")}</p> : null}
        <textarea aria-label={`${title} text`} value={text} onChange={(event) => { setText(event.target.value); setCopied(false); }} rows={15} className="w-full rounded-control border border-control p-3 text-sm leading-6" />
      </div>
      <div className="no-print mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => void copy()} className="min-h-10 rounded-control border border-control px-3 text-sm font-medium">{copied ? "Copied" : "Copy"}</button>
        <button type="button" onClick={() => window.print()} className="min-h-10 rounded-control border border-control px-3 text-sm font-medium">Print / save as PDF</button>
        {onSent ? <button type="button" disabled={sent} onClick={onSent} className="min-h-10 rounded-control bg-positive px-3 text-sm font-semibold text-white disabled:opacity-60">{sent ? `Marked as sent ${sentOn}` : "Mark as sent"}</button> : null}
      </div>
      {copyError ? <p role="alert" className="no-print mt-2 text-sm text-attention">Clipboard access was blocked. Select and copy the draft text above.</p> : null}
    </div>
  );
}

function ModalFrame({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-card bg-white p-5 shadow-xl sm:rounded-card sm:p-7">
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-semibold text-ink-950">{title}</h2><button type="button" aria-label="Close" onClick={onClose} className="rounded-control p-2 hover:bg-surface-soft"><X size={18} aria-hidden="true" /></button></div>
        {children}
      </section>
    </div>
  );
}
