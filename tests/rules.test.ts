import { describe, expect, it } from "vitest";
import { loadPersonas } from "../lib/personas";
import type { Account, Enquiry } from "../lib/schema";
import {
  ageFindings,
  enquiryFindings,
  errorFindings,
  foirFindings,
  hasNegativeStatus,
  mixFactorStatus,
  paymentFindings,
  runRules,
  statusFindings,
  utilisationFindings,
} from "../lib/rules";

const personas = loadPersonas();
const reportDate = "2026-12-21";
const sampleAccount = personas.rohan.accounts[0];

function card(balance: number, limit = 100): Account {
  return { ...sampleAccount, id: `card-${balance}`, currentBalance: balance, creditLimit: limit };
}

function enquiry(date: string, index: number): Enquiry {
  return { date, lender: `Sample lender ${index}`, purpose: "Credit card" };
}

describe("rule thresholds", () => {
  it("does not call missing payment history clean", () => {
    const report = { ...personas.meera, accounts: personas.meera.accounts.map((account) => ({ ...account, paymentHistory: [] })) };
    const factor = runRules(report).factors.find((item) => item.factor === "PAYMENT_HISTORY");
    expect(factor?.status).toBe("needs_work");
    expect(factor?.summary).toContain("was not readable");
  });

  it("flags combined and individual utilisation at the documented bands", () => {
    expect(utilisationFindings([card(30)])).toHaveLength(0);
    expect(utilisationFindings([card(31)])[0].severity).toBe("medium");
    expect(utilisationFindings([card(51)])[0].severity).toBe("high");
    expect(utilisationFindings([card(71)])[0].severity).toBe("critical");
    expect(utilisationFindings(personas.rohan.accounts).filter((finding) => finding.ruleId === "UTIL_CARD")).toHaveLength(3);
    expect(utilisationFindings(personas.rohan.accounts).find((finding) => finding.ruleId === "UTIL_OVERALL")?.severity).toBe("critical");
  });

  it("distinguishes recent, older, and currently overdue payment findings", () => {
    const recentLate = { ...sampleAccount, paymentHistory: [{ month: "2026-11", dpd: 30 }] };
    const olderLate = { ...sampleAccount, paymentHistory: [{ month: "2025-10", dpd: 60 }] };
    const overdue = { ...sampleAccount, overdueAmount: 5000 };
    const recentResult = paymentFindings([recentLate], reportDate);
    expect(recentResult.find((finding) => finding.ruleId === "LATE_RECENT")?.severity).toBe("medium");
    expect(paymentFindings([{ ...sampleAccount, paymentHistory: [{ month: "2026-10", dpd: 90 }] }], reportDate)
      .find((finding) => finding.ruleId === "LATE_RECENT")?.severity).toBe("critical");
    expect(paymentFindings([olderLate], reportDate).find((finding) => finding.ruleId === "LATE_OLDER")?.severity).toBe("medium");
    expect(paymentFindings([overdue], reportDate).find((finding) => finding.ruleId === "OVERDUE_NOW")?.severity).toBe("critical");
  });

  it("flags enquiry volume and short account age", () => {
    const three = [enquiry("2026-11-01", 1), enquiry("2026-10-01", 2), enquiry("2026-09-01", 3)];
    const five = [...three, enquiry("2026-08-01", 4), enquiry("2026-07-01", 5)];
    expect(enquiryFindings(three, reportDate)[0].severity).toBe("medium");
    expect(enquiryFindings(five, reportDate)[0].severity).toBe("high");
    expect(enquiryFindings(three.slice(0, 2), reportDate)).toHaveLength(0);

    expect(ageFindings([{ ...sampleAccount, openedOn: "2026-06-01" }], reportDate)[0].severity).toBe("high");
    expect(ageFindings([{ ...sampleAccount, openedOn: "2024-06-01" }], reportDate)[0].severity).toBe("medium");
    expect(ageFindings([{ ...sampleAccount, openedOn: "2021-01-01" }], reportDate)).toHaveLength(0);
  });

  it("flags negative account statuses and thin product mix", () => {
    const settled = { ...sampleAccount, status: "SETTLED" as const };
    expect(statusFindings([settled]).find((finding) => finding.ruleId === "NEG_STATUS")?.severity).toBe("high");
    expect(hasNegativeStatus([settled])).toBe(true);
    expect(statusFindings([sampleAccount]).some((finding) => finding.ruleId === "MIX_THIN")).toBe(true);
    expect(mixFactorStatus([sampleAccount])).toBe("hurting");
    expect(mixFactorStatus(personas.meera.accounts)).toBe("good");
  });

  it("marks possible errors and FOIR above cap", () => {
    const closed = { ...sampleAccount, status: "CLOSED" as const, currentBalance: 1000 };
    const duplicate = { ...sampleAccount, id: "duplicate-card" };
    const possibleErrors = errorFindings([closed, sampleAccount, duplicate]);
    expect(possibleErrors.find((finding) => finding.ruleId === "ERR_CLOSED_BALANCE")?.confidence).toBe("possible");
    expect(possibleErrors.find((finding) => finding.ruleId === "ERR_DUPLICATE")?.confidence).toBe("possible");

    const highFoir = foirFindings(personas.vikram.accounts, personas.vikram.profile);
    expect(highFoir[0].ruleId).toBe("FOIR_HIGH");
    expect(highFoir[0].severity).toBe("high");
  });
});

describe("persona rule results", () => {
  it("produces the required findings and factor states for every persona", () => {
    const results = Object.fromEntries(
      Object.entries(personas).map(([id, report]) => [id, runRules(report)]),
    );
    const codes = (id: keyof typeof results) => results[id].findings.map((finding) => finding.ruleId);

    expect(codes("rohan")).toContain("UTIL_OVERALL");
    expect(results.rohan.findings.find((finding) => finding.ruleId === "UTIL_OVERALL")?.severity).toBe("critical");
    expect(codes("rohan")).toContain("LATE_RECENT");
    expect(codes("rohan")).toContain("FOIR_HIGH");
    expect(results.rohan.findings.find((finding) => finding.ruleId === "FOIR_HIGH")?.severity).toBe("medium");

    expect(results.meera.findings.some((finding) => ["high", "critical"].includes(finding.severity))).toBe(false);
    expect(results.meera.factors.every((factor) => factor.status === "good" || factor.status === "needs_work")).toBe(true);

    expect(codes("arjun")).toContain("ENQ_RECENT");
    expect(results.arjun.findings.find((finding) => finding.ruleId === "ENQ_RECENT")?.severity).toBe("high");
    expect(codes("arjun")).toContain("AGE_SHORT");

    expect(results.sana.findings.find((finding) => finding.ruleId === "ERR_CLOSED_BALANCE")?.confidence).toBe("possible");
    expect(results.sana.findings.find((finding) => finding.ruleId === "ERR_DUPLICATE")?.confidence).toBe("possible");

    expect(codes("vikram")).toContain("OVERDUE_NOW");
    expect(codes("vikram")).toContain("NEG_STATUS");
    expect(results.vikram.findings.find((finding) => finding.ruleId === "FOIR_HIGH")?.severity).toBe("high");
  });

  it("runs the five synthetic reports within the 50 ms budget", () => {
    const startedAt = performance.now();
    for (const report of Object.values(personas)) runRules(report);
    expect(performance.now() - startedAt).toBeLessThan(50);
  });
});
