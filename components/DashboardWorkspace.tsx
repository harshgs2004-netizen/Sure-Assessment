"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUp } from "lucide-react";
import type { ReportAnalysis } from "@/lib/analyse";
import { rankActions } from "@/lib/actions/rank";
import type { Action, Finding } from "@/lib/schema";
import type { PlanResponse, SuspectedIssues } from "@/lib/ai/validate";
import { ActionPlan } from "./ActionPlan";
import { FactorStrip } from "./FactorStrip";
import { FindingsList } from "./FindingsList";
import { FoirCard } from "./FoirCard";
import { LoanValueCard } from "./LoanValueCard";
import { ProgressSummary } from "./ProgressSummary";
import { RepriceCard } from "./RepriceCard";
import { ScoreSnapshot } from "./ScoreSnapshot";
import { SectionNav } from "./SectionNav";
import { Simulator } from "./Simulator";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { DisputeModal, RepriceModal } from "./DraftModals";
import { ChatPanel } from "./ChatPanel";

export function DashboardWorkspace({ analysis }: { analysis: ReportAnalysis }) {
  const [responses, setResponses] = useState<Record<string, Finding["userResponse"]>>(
    Object.fromEntries(analysis.findings.filter((finding) => finding.userResponse).map((finding) => [finding.id, finding.userResponse])),
  );
  const [aiPlan, setAiPlan] = useState<PlanResponse>();
  const [aiIssues, setAiIssues] = useState<SuspectedIssues>();
  const [disputeFinding, setDisputeFinding] = useState<Finding>();
  const [repriceOpen, setRepriceOpen] = useState(false);
  const [warningsDismissed, setWarningsDismissed] = useState(false);
  const [monthlySurplus, setMonthlySurplus] = useState(analysis.report.profile.monthlySurplus ?? 0);
  const [budgetDraft, setBudgetDraft] = useState(analysis.report.profile.monthlySurplus && analysis.report.profile.monthlySurplus > 0 ? analysis.report.profile.monthlySurplus.toString() : "");
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [budgetError, setBudgetError] = useState<string>();
  const [statuses, setStatuses] = useState<Record<string, Action["status"]>>(
    Object.fromEntries(analysis.actions.map((action) => [action.id, action.status])),
  );
  const actions = useMemo(() =>
    rankActions(analysis.report, monthlySurplus > 0 ? monthlySurplus : undefined, responses).map((action) => ({
      ...action,
      status: statuses[action.id] ?? "todo",
    })), [analysis.report, monthlySurplus, responses, statuses]);
  const showReprice = actions.some((action) => action.type === "REPRICE_REQUEST");
  const reportAgeDays = Math.floor((Date.now() - new Date(`${analysis.report.reportDate}T00:00:00Z`).getTime()) / 86400000);

  useEffect(() => {
    let current = true;
    const reportId = analysis.report._id.replace(/^persona-/, "");
    const planRequest = fetch("/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, ...(monthlySurplus > 0 ? { monthlySurplus } : {}) }),
    }).then(async (response) => {
      if (!response.ok || !response.body) throw new Error("Plan wording unavailable");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const plan = JSON.parse(line.slice(6)) as PlanResponse & { source?: string };
            if (current) setAiPlan(plan);
          }
        }
        if (done) break;
      }
    });
    const issuesRequest = fetch("/api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId }),
    }).then(async (response) => {
      if (!response.ok) throw new Error("Issue wording unavailable");
      return await response.json() as SuspectedIssues & { source?: string };
    });
    void planRequest.catch(() => {
      // The deterministic dashboard remains usable when model wording is unavailable.
    });
    void issuesRequest.then((issues) => {
      if (current) setAiIssues(issues);
    }).catch(() => {
      // The deterministic dashboard remains usable when model wording is unavailable.
    });
    return () => { current = false; };
  }, [analysis.report._id, monthlySurplus]);

  async function saveBudget() {
    const value = budgetDraft.trim() === "" ? 0 : Number(budgetDraft);
    if (!Number.isFinite(value) || value < 0) {
      setBudgetError("Enter a valid monthly amount of ₹0 or more.");
      return;
    }
    setBudgetError(undefined);
    setBudgetSaving(true);
    try {
      if (analysis.report.source === "pdf") {
        const response = await fetch("/api/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reportId: analysis.report._id, profile: { monthlySurplus: value } }),
        });
        if (!response.ok) throw new Error("We could not save this budget. Try again.");
      }
      setMonthlySurplus(value);
    } catch (error) {
      setBudgetError(error instanceof Error ? error.message : "We could not save this budget. Try again.");
    } finally {
      setBudgetSaving(false);
    }
  }

  function updateStatus(id: string, status: Action["status"]) {
    setStatuses((current) => ({ ...current, [id]: status }));
    if (analysis.report.source === "pdf") void fetch(`/api/actions/${encodeURIComponent(id)}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: analysis.report._id, status }),
    });
  }

  async function respond(findingId: string, response: Finding["userResponse"]) {
    if (!response) return;
    setResponses((current) => ({ ...current, [findingId]: response }));
    try {
      await fetch(`/api/findings/${encodeURIComponent(findingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId: analysis.report._id.replace(/^persona-/, ""), userResponse: response }),
      });
    } catch {
      // The current selection stays visible; the dispute route still checks the saved response.
    }
  }

  return (
    <div className="min-h-screen bg-surface-soft">
      <SiteHeader source={analysis.report.source === "pdf" ? "Uploaded credit report" : "Credit report review"} />
      <main className="mx-auto max-w-[1200px] px-5 py-6 sm:px-8 sm:py-8">
        {!warningsDismissed && analysis.report.parseWarnings?.length ? <section aria-label="Report parsing notes" className="mb-5 rounded-card border border-attention bg-attention-soft p-4"><div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold text-ink-950">Review estimated or missing fields</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-700">{analysis.report.parseWarnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}</ul></div><button type="button" onClick={() => setWarningsDismissed(true)} className="rounded-control px-2 py-1 text-sm font-medium text-brand">Dismiss</button></div></section> : null}
        {analysis.report.source === "pdf" && reportAgeDays > 90 ? <p className="mb-5 rounded-control bg-attention-soft p-3 text-sm text-ink-700">This report is more than 90 days old. A newer report may reflect a different credit profile.</p> : null}
        <div className="mb-5 flex items-center justify-between gap-3">
          <a href="/start#cibil-guide" className="text-sm font-medium text-brand">← Get a CIBIL report</a>
          <div className="flex items-center gap-4"><a href="#snapshot" className="inline-flex items-center gap-1 text-xs text-ink-600"><ArrowUp size={14} aria-hidden="true" /> Back to top</a>{analysis.report.source === "pdf" ? <button type="button" onClick={async () => { if (!window.confirm("Delete this uploaded report and its saved progress?")) return; const response = await fetch(`/api/reports/${encodeURIComponent(analysis.report._id)}`, { method: "DELETE" }); if (response.ok) window.location.assign("/start"); }} className="text-xs font-medium text-attention">Delete report</button> : null}</div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
          <SectionNav showReprice={showReprice} />
          <div className="min-w-0 space-y-10 sm:space-y-12">
            <div><ScoreSnapshot analysis={{ ...analysis, actions }} /><FactorStrip factors={analysis.factors} /></div>
            <ActionPlan analysis={analysis} actions={actions} onStatusChange={updateStatus} wording={aiPlan} budgetDraft={budgetDraft} onBudgetDraftChange={(value) => { setBudgetDraft(value); setBudgetError(undefined); }} onSaveBudget={() => { void saveBudget(); }} budgetSaving={budgetSaving} budgetError={budgetError} />
            <LoanValueCard finance={analysis.finance} report={analysis.report} />
            <FindingsList findings={analysis.findings} responses={responses} onResponse={(id, response) => { void respond(id, response); }} onStartDispute={setDisputeFinding} suspectedIssues={aiIssues?.suspected_issues} />
            <Simulator report={analysis.report} />
            <FoirCard finance={analysis.finance} report={analysis.report} />
            <RepriceCard finance={analysis.finance} report={analysis.report} relevant={showReprice} onDraft={() => setRepriceOpen(true)} />
            <ProgressSummary actions={actions} findings={analysis.findings} responses={responses} />
          </div>
        </div>
      </main>
      {disputeFinding ? <DisputeModal report={analysis.report} finding={disputeFinding} reportId={analysis.report._id.replace(/^persona-/, "")} onClose={() => setDisputeFinding(undefined)} onMarkedSent={(id) => updateStatus(id, "done")} /> : null}
      {repriceOpen ? <RepriceModal report={analysis.report} reportId={analysis.report._id.replace(/^persona-/, "")} onClose={() => setRepriceOpen(false)} /> : null}
      <SiteFooter />
      <ChatPanel reportId={analysis.report._id.replace(/^persona-/, "")} />
    </div>
  );
}
