"use client";

import { useMemo, useState } from "react";
import { ArrowUp } from "lucide-react";
import type { ReportAnalysis } from "@/lib/analyse";
import { rankActions } from "@/lib/actions/rank";
import type { Action, Finding } from "@/lib/schema";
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

export function DashboardWorkspace({ analysis }: { analysis: ReportAnalysis }) {
  const [responses, setResponses] = useState<Record<string, Finding["userResponse"]>>({});
  const [statuses, setStatuses] = useState<Record<string, Action["status"]>>(
    Object.fromEntries(analysis.actions.map((action) => [action.id, action.status])),
  );
  const actions = useMemo(() =>
    rankActions(analysis.report, undefined, responses).map((action) => ({
      ...action,
      status: statuses[action.id] ?? "todo",
    })), [analysis.report, responses, statuses]);
  const showReprice = actions.some((action) => action.type === "REPRICE_REQUEST");

  function updateStatus(id: string, status: Action["status"]) {
    setStatuses((current) => ({ ...current, [id]: status }));
  }

  function respond(findingId: string, response: Finding["userResponse"]) {
    if (!response) return;
    setResponses((current) => ({ ...current, [findingId]: response }));
  }

  return (
    <div className="min-h-screen bg-surface-soft">
      <SiteHeader source={`Sample profile: ${analysis.report.profile.name.replace(" (sample)", "")}`} />
      <main className="mx-auto max-w-[1200px] px-5 py-6 sm:px-8 sm:py-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <a href="/start" className="text-sm font-medium text-brand">← All sample profiles</a>
          <a href="#snapshot" className="inline-flex items-center gap-1 text-xs text-ink-600"><ArrowUp size={14} aria-hidden="true" /> Back to top</a>
        </div>
        <div className="grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
          <SectionNav showReprice={showReprice} />
          <div className="min-w-0 space-y-10 sm:space-y-12">
            <div><ScoreSnapshot analysis={{ ...analysis, actions }} /><FactorStrip factors={analysis.factors} /></div>
            <ActionPlan analysis={analysis} actions={actions} onStatusChange={updateStatus} />
            <LoanValueCard finance={analysis.finance} report={analysis.report} />
            <FindingsList findings={analysis.findings} responses={responses} onResponse={respond} />
            <Simulator report={analysis.report} />
            <FoirCard finance={analysis.finance} report={analysis.report} />
            <RepriceCard finance={analysis.finance} report={analysis.report} relevant={showReprice} />
            <ProgressSummary actions={actions} findings={analysis.findings} responses={responses} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
