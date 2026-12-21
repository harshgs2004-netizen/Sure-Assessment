const indianIntegerFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const indianDecimalFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** Formats a rupee amount using Indian lakh and crore grouping. */
export function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) return "—";
  return `₹${indianIntegerFormatter.format(Math.round(amount))}`;
}

/** Formats a percentage as a compact value, with one decimal by default. */
export function formatPct(value: number, fractionDigits = 1): string {
  if (!Number.isFinite(value)) return "—";
  return `${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)}%`;
}

/** Formats an ISO date or Date for display in a consistent Indian locale. */
export function formatDate(date: string | Date): string {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

/** Uses Indian grouping for exact figures while retaining up to two decimals. */
export function formatInrDecimal(amount: number): string {
  if (!Number.isFinite(amount)) return "—";
  return `₹${indianDecimalFormatter.format(amount)}`;
}
