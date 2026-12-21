import { describe, expect, it } from "vitest";
import { formatDate, formatInr, formatPct } from "../lib/format";

describe("format helpers", () => {
  it("formats rupees with Indian lakh and crore grouping", () => {
    expect(formatInr(5_000_000)).toBe("₹50,00,000");
    expect(formatInr(12_345_678)).toBe("₹1,23,45,678");
  });

  it("formats percentages and dates for display", () => {
    expect(formatPct(82.34)).toBe("82.3%");
    expect(formatDate("2026-12-21")).toBe("21 Dec 2026");
  });

  it("handles invalid numeric and date values", () => {
    expect(formatInr(Number.NaN)).toBe("—");
    expect(formatPct(Number.POSITIVE_INFINITY)).toBe("—");
    expect(formatDate("not-a-date")).toBe("—");
  });
});
