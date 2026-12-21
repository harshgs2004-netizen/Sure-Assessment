import { notFound } from "next/navigation";
import { analyseReport } from "@/lib/analyse";
import { getReport } from "@/lib/reports";
import { DashboardWorkspace } from "@/components/DashboardWorkspace";

export default async function DashboardPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const report = await getReport(reportId);
  if (!report) notFound();
  return <DashboardWorkspace analysis={analyseReport(report)} />;
}
