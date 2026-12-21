import { CalendarCheck, Clock3, Gauge, Layers3, Search } from "lucide-react";
import type { FactorAssessment } from "@/lib/rules/types";

const factorNames: Record<FactorAssessment["factor"], string> = {
  PAYMENT_HISTORY: "Payment history",
  UTILISATION: "Utilisation",
  CREDIT_AGE: "Credit age",
  MIX: "Credit mix",
  ENQUIRIES: "Enquiries",
};

const icons = {
  PAYMENT_HISTORY: CalendarCheck,
  UTILISATION: Gauge,
  CREDIT_AGE: Clock3,
  MIX: Layers3,
  ENQUIRIES: Search,
};

const statusCopy = { good: "Good", needs_work: "Needs work", hurting: "Hurting" };
const statusStyle = {
  good: "bg-positive-soft text-positive",
  needs_work: "bg-attention-soft text-attention",
  hurting: "bg-danger-soft text-danger",
};

export function FactorStrip({ factors }: { factors: FactorAssessment[] }) {
  return (
    <div className="mt-5">
      <h2 className="mb-3 text-sm font-semibold text-ink-800">Five factors behind your report</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {factors.map((factor) => {
          const Icon = icons[factor.factor];
          return (
            <article key={factor.factor} className="rounded-card border border-line bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink-950"><Icon size={17} aria-hidden="true" /> {factorNames[factor.factor]}</span>
              </div>
              <span className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[factor.status]}`}>
                {statusCopy[factor.status]}
              </span>
              <p className="mt-3 text-xs leading-5 text-ink-600">{factor.summary}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
