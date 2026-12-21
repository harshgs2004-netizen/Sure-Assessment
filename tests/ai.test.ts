import { afterEach, describe, expect, it } from "vitest";
import { makeCacheHash, readCache, writeCache } from "../lib/ai/cache";
import { generateIssuesWithFallback } from "../lib/ai/issues";
import { maskForAI, unmaskFromServer } from "../lib/ai/mask";
import { generatePlanWithFallback } from "../lib/ai/plan";
import { assertGroundedNumbers, validateDraftText, validateIssuesOutput, validatePlanOutput } from "../lib/ai/validate";
import { loadPersonas } from "../lib/personas";
import { runRules } from "../lib/rules";
import { analyseReport } from "../lib/analyse";
import type { Action } from "../lib/schema";

const oldKey = process.env.GEMINI_API_KEY;
const report = loadPersonas().rohan;
const action: Action = {
  id: "PAYDOWN-card-a",
  type: "PAYDOWN",
  accountId: "rohan-card-a",
  params: { payNeeded: 5000 },
  scoreImpact: [5, 15],
  effort: 2,
  urgency: 2,
  priority: 5,
  status: "todo",
  updatedAt: report.createdAt,
};
const facts = { actions: [{ actionId: action.id, params: action.params }], allowedStepCount: [2, 3] };
const validPlan = JSON.stringify({
  plan: [{ actionId: action.id, title: "Pay down the card", why: "This lowers the reported balance.", steps: ["Check your monthly budget.", "Make a payment when it fits."], timeframe: "When your budget allows" }],
  summary: "Review the steps and use the estimate as a guide.",
});

afterEach(() => {
  if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = oldKey;
});

describe("AI output validators", () => {
  it("accepts valid structured plan wording", () => {
    expect(validatePlanOutput(validPlan, [action.id], facts).plan).toHaveLength(1);
  });

  it("rejects malformed JSON and unknown action IDs", () => {
    expect(() => validatePlanOutput("not JSON", [action.id], facts)).toThrow("valid JSON");
    const unknown = JSON.stringify({
      plan: [{ actionId: "unknown", title: "Title", why: "Reason", steps: ["First", "Second"], timeframe: "Soon" }],
      summary: "Summary",
    });
    expect(() => validatePlanOutput(unknown, [action.id], facts)).toThrow("action ID");
  });

  it("rejects invented amounts and promise language", () => {
    expect(() => assertGroundedNumbers("Pay ₹9,999 now.", facts)).toThrow("number not found");
    expect(() => validateDraftText("We guarantee your score will increase.", facts)).toThrow("promise language");
  });

  it("checks suspected issue IDs and numbers", () => {
    const output = JSON.stringify({ suspected_issues: [{ findingId: "ERR-1", reason: "Check the balance shown.", confidence: "medium", questionForUser: "Do you recognise this account?" }] });
    expect(validateIssuesOutput(output, ["ERR-1"], { balance: 1000 }).suspected_issues).toHaveLength(1);
    const unknown = output.replace("ERR-1", "ERR-OTHER");
    expect(() => validateIssuesOutput(unknown, ["ERR-1"], { balance: 1000 })).toThrow("finding ID");
  });
});

describe("Gemini safety wrappers", () => {
  it("masks explicit PII and unpacks it only when asked on the server", () => {
    const result = maskForAI({ name: "Sample Borrower", note: "PAN ABCDE1234F" }, ["Sample Borrower"]);
    expect(JSON.stringify(result.value)).not.toContain("Sample Borrower");
    expect(JSON.stringify(result.value)).not.toContain("ABCDE1234F");
    expect(unmaskFromServer("Hello [REDACTED_1]", result.unmaskMap)).toContain("Sample Borrower");
  });

  it("masks long account or ID numbers and street addresses in free text", () => {
    const result = maskForAI({ notes: "Use reference 123456789012 and send it to 25 Sample Road, Pune." });
    const masked = JSON.stringify(result.value);
    expect(masked).not.toMatch(/123456789012|25 Sample Road/i);
    expect(masked).toContain("[ADDRESS]");
  });

  it("makes a stable cache key that includes mode and prompt version", () => {
    const key = makeCacheHash({ mode: "plan", findings: { a: 1 }, finance: { b: 2 }, promptVersion: "v1" });
    expect(key).toMatch(/^[a-f0-9]{64}$/);
    expect(makeCacheHash({ mode: "issues", findings: { a: 1 }, finance: { b: 2 }, promptVersion: "v1" })).not.toBe(key);
  });

  it("serves newly generated output from the fast in-memory cache", async () => {
    writeCache("cache-test-hash", "plan", { summary: "Ready" });
    await expect(readCache("cache-test-hash", "plan")).resolves.toEqual({ summary: "Ready" });
  });

  it("retries one invalid model response and accepts the second valid response", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    let calls = 0;
    const result = await generatePlanWithFallback([action], report, undefined, async () => {
      calls += 1;
      return calls === 1 ? "bad json" : validPlan;
    });
    expect(calls).toBe(2);
    expect(result.source).toBe("gemini");
    expect(result.attempts).toBe(2);
  });

  it("returns the template plan after two consecutive failures", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    let calls = 0;
    const result = await generatePlanWithFallback([action], report, undefined, async () => {
      calls += 1;
      return "bad json";
    });
    expect(calls).toBe(2);
    expect(result.source).toBe("template");
    expect(result.plan[0].actionId).toBe(action.id);
  });

  it("keeps all five persona plans grounded under a mocked model", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    for (const persona of Object.values(loadPersonas())) {
      const analysis = analyseReport(persona);
      const result = await generatePlanWithFallback(analysis.actions, persona, undefined, async (prompt) => {
        const factsText = prompt.slice(prompt.indexOf("FACTS:") + 6);
        const factsValue = JSON.parse(factsText) as { actions: Array<{ actionId: string }> };
        return JSON.stringify({
          plan: factsValue.actions.slice(0, 3).map(({ actionId }) => ({
            actionId,
            title: "Review this suggested step",
            why: "It may help improve your credit profile.",
            steps: ["Check the account details.", "Choose a step that fits your budget."],
            timeframe: "When convenient",
          })),
          summary: "Review these estimated steps before acting.",
        });
      });
      expect(result.source).toBe("gemini");
      expect(result.plan.every((item) => analysis.actions.some((candidate) => candidate.id === item.actionId))).toBe(true);
      const wording = result.plan.flatMap((item) => [item.title, item.why, ...item.steps, item.timeframe]).join(" ");
      expect(wording).not.toMatch(/₹\s*\d|\b\d[\d,]*\b/);
    }
  });

  it("keeps suspected issue review available with template wording", async () => {
    const candidates = runRules(loadPersonas().sana).findings.filter((finding) => finding.confidence === "possible");
    const result = await generateIssuesWithFallback(candidates, loadPersonas().sana, async () => "bad json");
    expect(result.source).toBe("template");
    expect(result.suspected_issues).toHaveLength(candidates.length);
  });
});
