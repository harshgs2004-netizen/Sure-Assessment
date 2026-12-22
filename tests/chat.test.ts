import { describe, expect, it } from "vitest";
import { answerCreditQuestion } from "../lib/chat/answer";
import { loadPersonas } from "../lib/personas";
import { POST } from "../app/api/chat/route";

const personas = loadPersonas();

describe("credit chat answers", () => {
  it("calculates a home loan check from report income and obligations", () => {
    const reply = answerCreditQuestion(personas.rohan, "Can I get a home loan of ₹50 lakh?");
    expect(reply.kind).toBe("loan_check");
    expect(reply.facts.tenureMonths).toBe(240);
    expect(reply.answer).toContain("FOIR");
    expect(reply.answer).toContain("illustrative");
  });

  it("asks for a personal loan rate rather than making one up", () => {
    const reply = answerCreditQuestion(personas.rohan, "What EMI for a personal loan of ₹5 lakh?");
    expect(reply.answer).toContain("annual rate");
    expect(reply.answer).not.toContain("estimated EMI");
  });

  it("answers a home-loan follow-up with tenure, affordability, readiness, and a prior-score correction", () => {
    const reply = answerCreditQuestion(
      personas.rohan,
      "Also I’m planning to get a home loan of 5000000 for 20 years, is it possible with my current score?",
      [{ role: "assistant", text: "Your CIBIL report shows a score of 664." }],
    );
    expect(reply.kind).toBe("loan_check");
    expect(reply.facts.tenureMonths).toBe(240);
    expect(reply.answer).toContain("earlier chat said 664");
    expect(reply.answer).toContain("report currently shows 662");
    expect(reply.answer).toContain("₹44,186");
    expect(reply.answer).toContain("92.4%");
    expect(reply.answer).toContain("NOT_YET");
    expect(reply.answer).toContain("60-day late payment on Meridian Auto Credit");
    expect(reply.answer).toContain("estimated loan of about");
  });

  it("gives the report based score plan and definition answers", () => {
    const scorePlan = answerCreditQuestion(personas.rohan, "How do I reach a score of 750?");
    expect(scorePlan.kind).toBe("score_plan");
    expect(scorePlan.answer).toContain("Northstar Bank card");
    expect(scorePlan.answer).toContain("₹44,001");
    expect(scorePlan.answer).toContain("Union Crest Bank card");
    expect(scorePlan.answer).toContain("overlap");
    expect(scorePlan.answer.match(/17–38 points/g)).toHaveLength(1);
    expect(answerCreditQuestion(personas.rohan, "What is DPD?").answer).toContain("days past due");
  });

  it("simulates closing the oldest card using that account’s own balance and limit", () => {
    const reply = answerCreditQuestion(personas.rohan, "Should I close my oldest card?");
    expect(reply.kind).toBe("report");
    expect(reply.answer).toContain("oldest active account");
    expect(reply.answer).toContain("balance");
  });

  it("sequences score-plan paydowns when the user gives a monthly budget", () => {
    const reply = answerCreditQuestion(personas.rohan, "How can I reach 750 with ₹10,000 per month?");
    expect(reply.answer).toContain("₹10,000 per month for 5 months, starting in month 1");
    expect(reply.answer).toContain("starting in month 6");
  });
});

describe("POST /api/chat", () => {
  it("answers a sample report without database or model configuration", async () => {
    const response = await POST(new Request("http://local/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: "rohan", message: "What is FOIR?" }),
    }));
    expect(response.status).toBe(200);
    expect((await response.json()).answer).toContain("FOIR compares");
  });
});
