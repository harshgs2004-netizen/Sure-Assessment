import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { CibilReportGuide } from "@/components/CibilReportGuide";
import { UploadReport } from "@/components/UploadReport";

export default function StartPage() {
  return (
    <div className="min-h-screen bg-surface-soft">
      <SiteHeader />
      <main className="mx-auto max-w-[1200px] space-y-6 px-5 py-8 sm:px-8 sm:py-12">
        <CibilReportGuide />
        <UploadReport />
      </main>
      <SiteFooter />
    </div>
  );
}
