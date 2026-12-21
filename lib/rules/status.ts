import type { Account, Finding } from "../schema";

export function statusFindings(accounts: Account[]): Finding[] {
  const findings: Finding[] = accounts.flatMap((account) => {
    if (!["SETTLED", "WRITTEN_OFF", "SUSPENDED"].includes(account.status)) return [];
    return [{
      id: `NEG_STATUS-${account.id}`,
      ruleId: "NEG_STATUS",
      severity: "high" as const,
      factor: "PAYMENT_HISTORY" as const,
      accountId: account.id,
      title: `${account.lender} reports this account as ${account.status.toLowerCase().replace("_", " ")}`,
      evidence: { status: account.status, balance: account.currentBalance },
      confidence: "certain" as const,
    }];
  });

  const activeAccounts = accounts.filter((account) => account.status === "ACTIVE");
  const productTypes = new Set(activeAccounts.map((account) => account.type));
  if (activeAccounts.length > 0 && productTypes.size === 1) {
    findings.push({
      id: "MIX_THIN",
      ruleId: "MIX_THIN",
      severity: "low",
      factor: "MIX",
      title: "Your active report shows one kind of credit account",
      evidence: { activeAccountCount: activeAccounts.length, productTypeCount: productTypes.size },
      confidence: "certain",
    });
  }
  return findings;
}

export function hasNegativeStatus(accounts: Account[]): boolean {
  return accounts.some((account) => ["SETTLED", "WRITTEN_OFF", "SUSPENDED"].includes(account.status));
}

export function hasThinMix(accounts: Account[]): boolean {
  const activeAccounts = accounts.filter((account) => account.status === "ACTIVE");
  const types = new Set(activeAccounts.map((account) => account.type));
  return activeAccounts.length < 2 || types.size <= 1;
}

export function mixFactorStatus(accounts: Account[]): "good" | "needs_work" | "hurting" {
  const activeAccounts = accounts.filter((account) => account.status === "ACTIVE");
  if (activeAccounts.length < 2) return "hurting";
  const hasSecured = activeAccounts.some((account) => account.secured);
  const hasUnsecured = activeAccounts.some((account) => !account.secured);
  return hasSecured && hasUnsecured ? "good" : "needs_work";
}
