/** Monthly payment for a principal, annual percentage rate, and month count. */
export function emi(principal: number, annualRatePct: number, months: number): number {
  if (principal < 0 || annualRatePct < 0 || months <= 0) {
    throw new RangeError("Principal and rate must be non-negative, and months must be positive.");
  }
  const monthlyRate = annualRatePct / 12 / 100;
  if (monthlyRate === 0) return principal / months;
  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * factor) / (factor - 1);
}

export function totalInterest(principal: number, annualRatePct: number, months: number): number {
  return emi(principal, annualRatePct, months) * months - principal;
}

/** Loan principal supported by a fixed monthly EMI. */
export function principalFromEmi(emiAmount: number, annualRatePct: number, months: number): number {
  if (emiAmount < 0 || annualRatePct < 0 || months <= 0) {
    throw new RangeError("EMI and rate must be non-negative, and months must be positive.");
  }
  const monthlyRate = annualRatePct / 12 / 100;
  if (monthlyRate === 0) return emiAmount * months;
  const factor = Math.pow(1 + monthlyRate, months);
  return (emiAmount * (factor - 1)) / (monthlyRate * factor);
}
