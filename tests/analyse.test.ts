import { describe, expect, it } from "vitest";
import { analyseReport } from "../lib/analyse";
import { loadPersonas } from "../lib/personas";
import { POST } from "../app/api/analyse/route";

const personas = loadPersonas();

describe("report analysis", () => {
  it("combines rule, finance, score value, and action results", () => {
    const analysis = analyseReport(personas.rohan);
    expect(analysis.findings.length).toBeGreaterThan(0);
    expect(analysis.finance.foirStatus).toBe("tight");
    expect(analysis.finance.capacity).toBeGreaterThan(0);
    expect(analysis.finance.eligibleLoan).toBeGreaterThan(0);
    expect(analysis.finance.scoreValue?.currentBand.label).toBe("650 to 699");
    expect(analysis.actions[0].type).toBe("PAYDOWN");
    expect(analysis.findingsHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("computes Meera's reprice opportunity and returns finite JSON values", () => {
    const analysis = analyseReport(personas.meera);
    expect(analysis.finance.reprice?.bandRatePct).toBe(7.85);
    expect(analysis.actions.some((action) => action.type === "REPRICE_REQUEST")).toBe(true);
    expect(JSON.parse(JSON.stringify(analysis)).finance.foir).toBeCloseTo(0.3079, 3);
  });
});

describe("POST /api/analyse", () => {
  it("analyses a sample persona without a database call", async () => {
    const response = await POST(new Request("http://local/api/analyse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: "arjun" }),
    }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.report.score).toBe(705);
    expect(result.findings.some((finding: { ruleId: string }) => finding.ruleId === "ENQ_RECENT")).toBe(true);
  });

  it("returns clear errors for invalid or missing sample IDs", async () => {
    const invalid = await POST(new Request("http://local/api/analyse", { method: "POST", body: "not json" }));
    expect(invalid.status).toBe(400);
    const missing = await POST(new Request("http://local/api/analyse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: "unknown" }),
    }));
    expect(missing.status).toBe(404);
  });
});
