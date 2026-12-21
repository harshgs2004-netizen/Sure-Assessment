import { notFound } from "next/navigation";
import { analyseReport } from "@/lib/analyse";
import { getReportState } from "@/lib/reports";
import { DashboardWorkspace } from "@/components/DashboardWorkspace";

export default async function DashboardPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const state = await getReportState(reportId);
  if (!state) notFound();
  const analysis = state.analysis ? { ...analyseReport(state.report), ...state.analysis, report: state.report } : analyseReport(state.report);
  return <DashboardWorkspace analysis={analysis} />;
}
