import type { Enquiry, Finding } from "../schema";
import { RULE_THRESHOLDS } from "../actions/config";

function monthIndex(value: string): number {
  const [year, month] = value.slice(0, 7).split("-").map(Number);
  return year * 12 + month - 1;
}

export function recentEnquiryCount(enquiries: Enquiry[], reportDate: string): number {
  const reportMonth = monthIndex(reportDate);
  return enquiries.filter((enquiry) => {
    const ageInMonths = reportMonth - monthIndex(enquiry.date);
    return ageInMonths >= 0 && ageInMonths < RULE_THRESHOLDS.enquiries.lookbackMonths;
  }).length;
}

export function enquiryFindings(enquiries: Enquiry[], reportDate: string): Finding[] {
  const count = recentEnquiryCount(enquiries, reportDate);
  if (count < RULE_THRESHOLDS.enquiries.medium) return [];
  return [{
    id: "ENQ_RECENT",
    ruleId: "ENQ_RECENT",
    severity: count >= RULE_THRESHOLDS.enquiries.high ? "high" : "medium",
    factor: "ENQUIRIES",
    title: `${count} credit checks appear in the past six months`,
    evidence: { enquiryCount: count, lookbackMonths: RULE_THRESHOLDS.enquiries.lookbackMonths },
    confidence: "certain",
  }];
}
