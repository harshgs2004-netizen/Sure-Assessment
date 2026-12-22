import type { Account, Report } from "../schema";

export type CloseCardSimulation = { accountId: string; lender: string; balance: number; isOldest: boolean; combinedUtilisationBefore: number | null; combinedUtilisationAfter: number | null };

export function simulateCloseCard(report: Report, accountId: string): CloseCardSimulation {
  const account = report.accounts.find((item) => item.id === accountId);
  if (!account || account.type !== "CREDIT_CARD" || account.status !== "ACTIVE") throw new RangeError("Choose an active credit card from this report.");
  const cards = report.accounts.filter((item) => item.type === "CREDIT_CARD" && item.status === "ACTIVE");
  const totalLimit = cards.reduce((sum, card) => sum + (card.creditLimit ?? 0), 0);
  const totalBalance = cards.reduce((sum, card) => sum + card.currentBalance, 0);
  const afterLimit = totalLimit - (account.creditLimit ?? 0);
  const afterBalance = totalBalance - account.currentBalance;
  const oldest = report.accounts.filter((item) => item.status === "ACTIVE").sort((a, b) => Date.parse(a.openedOn) - Date.parse(b.openedOn))[0];
  return {
    accountId, lender: account.lender, balance: account.currentBalance, isOldest: oldest?.id === account.id,
    combinedUtilisationBefore: totalLimit > 0 ? (totalBalance / totalLimit) * 100 : null,
    combinedUtilisationAfter: afterLimit > 0 ? (afterBalance / afterLimit) * 100 : null,
  };
}
