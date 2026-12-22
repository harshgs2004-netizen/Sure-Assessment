"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { FileUp, ShieldCheck } from "lucide-react";

type UploadStage = "idle" | "reading" | "detecting" | "checking" | "details" | "error";
type UploadResponse = { reportId: string; parseWarnings: string[]; error?: { message: string } };

export async function readUploadResponse(response: Response): Promise<UploadResponse> {
  const text = await response.text();
  let result: UploadResponse;
  try {
    result = JSON.parse(text) as UploadResponse;
  } catch {
    const status = response.ok ? "" : ` (HTTP ${response.status})`;
    throw new Error(`The upload service returned an unreadable response${status}. Please try again.`);
  }
  if (!response.ok) throw new Error(result.error?.message ?? `The request could not be completed (HTTP ${response.status}).`);
  return result;
}

export function UploadReport() {
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File>();
  const [stage, setStage] = useState<UploadStage>("idle");
  const [reportId, setReportId] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [income, setIncome] = useState("");
  const [otherEmis, setOtherEmis] = useState("");
  const [surplus, setSurplus] = useState("");
  const [homeLoanKind, setHomeLoanKind] = useState<"planned" | "existing">("planned");
  const [homeLoanAmount, setHomeLoanAmount] = useState("");
  const [homeLoanTenure, setHomeLoanTenure] = useState("");
  const [homeLoanRate, setHomeLoanRate] = useState("");
  const [homeLoanLender, setHomeLoanLender] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);
  const progressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function runAnalysis(id: string) {
    const response = await fetch("/api/analyse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: id }),
    });
    if (!response.ok) throw new Error("We saved the report but could not run the checks. Please retry.");
  }

  async function upload() {
    if (!file || !consent) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("This PDF is over 10 MB. Choose a smaller file.");
      setStage("error");
      return;
    }
    setError("");
    setStage("reading");
    progressTimer.current = setTimeout(() => setStage("detecting"), 650);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/report", { method: "POST", body: form });
      const result = await readUploadResponse(response);
      if (progressTimer.current) clearTimeout(progressTimer.current);
      setReportId(result.reportId);
      setWarnings(result.parseWarnings ?? []);
      setStage("checking");
      await runAnalysis(result.reportId);
      setStage("details");
    } catch (caught) {
      if (progressTimer.current) clearTimeout(progressTimer.current);
      setError(caught instanceof Error ? caught.message : "The report could not be read.");
      setStage("error");
    }
  }

  async function submitDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingDetails(true);
    setError("");
    const profile: Record<string, unknown> = {};
    if (income) profile.monthlyNetIncome = Number(income);
    if (otherEmis) profile.additionalMonthlyEmis = Number(otherEmis);
    if (surplus) profile.monthlySurplus = Number(surplus);
    if (homeLoanAmount && homeLoanTenure) {
      profile.homeLoan = {
        kind: homeLoanKind,
        amount: Number(homeLoanAmount),
        tenureMonths: Number(homeLoanTenure),
        ...(homeLoanKind === "existing" && homeLoanRate ? { currentRatePct: Number(homeLoanRate) } : {}),
        ...(homeLoanLender ? { lender: homeLoanLender } : {}),
      };
    }
    try {
      if (Object.keys(profile).length > 0) {
        const response = await fetch("/api/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reportId, profile }),
        });
        await readUploadResponse(response);
        await runAnalysis(reportId);
      }
      window.location.assign(`/dashboard/${encodeURIComponent(reportId)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The details could not be saved.");
      setSavingDetails(false);
    }
  }

  return (
    <section id="upload" className="mt-10 rounded-card border border-line bg-white p-5 sm:p-7">
      <div className="flex gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"><FileUp size={20} aria-hidden="true" /></div>
        <div className="max-w-3xl flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Optional</p>
          <h2 className="mt-1 text-xl font-semibold text-ink-950">Upload a credit report</h2>
          <p className="mt-2 text-sm leading-6 text-ink-600">Choose a text-based PDF credit report. PDFs must be 10 MB or smaller and have no more than 30 pages.</p>
          {stage === "details" ? (
            <>
              {warnings.length ? <div className="mt-4 rounded-control border border-attention bg-attention-soft p-3 text-sm"><p className="font-semibold">Please review these estimated or missing fields</p><ul className="mt-2 list-disc space-y-1 pl-5">{warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}</ul></div> : null}
              <form onSubmit={submitDetails} className="mt-5 space-y-4">
                <h3 className="font-semibold">Optional details</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberField label="Net monthly income (₹)" value={income} onChange={setIncome} />
                  <NumberField label="Other monthly EMIs not shown (₹)" value={otherEmis} onChange={setOtherEmis} />
                  <NumberField label="Monthly amount available for debt reduction (₹)" value={surplus} onChange={setSurplus} />
                </div>
                <fieldset className="rounded-control border border-line p-4">
                  <legend className="px-1 text-sm font-semibold">Home loan details (optional)</legend>
                  <div className="mt-2 flex gap-4 text-sm"><label><input type="radio" checked={homeLoanKind === "planned"} onChange={() => setHomeLoanKind("planned")} /> Planned</label><label><input type="radio" checked={homeLoanKind === "existing"} onChange={() => setHomeLoanKind("existing")} /> Existing</label></div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <NumberField label="Loan amount (₹)" value={homeLoanAmount} onChange={setHomeLoanAmount} />
                    <NumberField label="Tenure (months)" value={homeLoanTenure} onChange={setHomeLoanTenure} />
                    {homeLoanKind === "existing" ? <><NumberField label="Current rate (%)" value={homeLoanRate} onChange={setHomeLoanRate} /><label className="block text-sm font-medium">Lender<input value={homeLoanLender} onChange={(event) => setHomeLoanLender(event.target.value)} maxLength={120} className="mt-1 min-h-11 w-full rounded-control border border-control px-3 font-normal" /></label></> : null}
                  </div>
                </fieldset>
                {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
                <div className="flex flex-wrap gap-2"><button disabled={savingDetails} className="min-h-11 rounded-control bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">{savingDetails ? "Saving…" : "Continue to dashboard"}</button><button type="button" disabled={savingDetails} onClick={() => window.location.assign(`/dashboard/${encodeURIComponent(reportId)}`)} className="min-h-11 rounded-control border border-control px-4 text-sm font-medium">Skip details</button></div>
              </form>
            </>
          ) : null}
          {stage === "idle" || stage === "error" ? <>
            <label className="mt-5 flex items-start gap-3 rounded-control bg-surface-soft p-3 text-sm leading-5 text-ink-700"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" /><span>I agree to upload this report for parsing. The PDF itself is discarded after parsing; extracted report details and dashboard progress are encrypted in the demo database. I can delete the uploaded report from its dashboard.</span></label>
            <label className="mt-4 block text-sm font-medium">PDF file<input type="file" accept="application/pdf,.pdf" disabled={!consent} onChange={(event) => { setFile(event.target.files?.[0]); setError(""); }} className="mt-2 block w-full text-sm text-ink-600 file:mr-3 file:min-h-10 file:rounded-control file:border-0 file:bg-brand-soft file:px-3 file:font-medium file:text-brand disabled:opacity-50" /></label>
            {error ? <p role="alert" className="mt-3 text-sm text-danger">{error}</p> : null}
            <div className="mt-4 flex flex-wrap items-center gap-3"><button type="button" disabled={!consent || !file} onClick={() => void upload()} className="min-h-11 rounded-control bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">Upload and read report</button><span className="inline-flex items-center gap-2 text-xs text-ink-600"><ShieldCheck size={15} aria-hidden="true" /> Original PDF is not kept</span></div>
            {stage === "error" ? <div className="mt-4 flex gap-4 text-sm"><button type="button" onClick={() => { setStage("idle"); setError(""); }} className="font-semibold text-brand">Retry</button><Link href="/start#cibil-guide" className="font-semibold text-brand">Review the CIBIL report steps</Link></div> : null}
          </> : null}
          {stage === "reading" || stage === "detecting" || stage === "checking" ? <ol aria-live="polite" className="mt-5 space-y-3 text-sm">{["Reading your report", "Detecting accounts and enquiries", "Running credit checks"].map((label, index) => { const active = (stage === "reading" && index === 0) || (stage === "detecting" && index === 1) || (stage === "checking" && index === 2); const complete = (stage === "detecting" && index === 0) || (stage === "checking" && index < 2); return <li key={label} className={`flex items-center gap-3 ${active ? "font-semibold text-brand" : "text-ink-600"}`}><span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${complete ? "bg-positive-soft text-positive" : active ? "bg-brand-soft" : "bg-surface-soft"}`}>{complete ? "✓" : index + 1}</span>{label}</li>; })}</ol> : null}
        </div>
      </div>
    </section>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-sm font-medium">{label}<input type="number" min="0" step="any" value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 min-h-11 w-full rounded-control border border-control px-3 font-normal" /></label>;
}
