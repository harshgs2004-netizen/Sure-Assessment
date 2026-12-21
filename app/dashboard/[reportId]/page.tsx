import { notFound } from "next/navigation";
import { analyseReport } from "@/lib/analyse";
import { getPersona } from "@/lib/personas";
import { DashboardWorkspace } from "@/components/DashboardWorkspace";

export default async function DashboardPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const report = getPersona(reportId);
  if (!report) notFound();
  return <DashboardWorkspace analysis={analyseReport(report)} />;
}
