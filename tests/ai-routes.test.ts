import { describe, expect, it } from "vitest";
import { POST as planPost } from "../app/api/plan/route";
import { POST as issuesPost } from "../app/api/issues/route";

describe("AI routes keep the deterministic dashboard available", () => {
  it("returns a validated template plan as an event stream when no key is configured", async () => {
    const response = await planPost(new Request("http://local/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: "meera" }),
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    const dataLine = (await response.text()).split(/\r?\n/).find((line) => line.startsWith("data: "));
    const result = JSON.parse(dataLine!.slice(6));
    expect(result.source).toBe("template");
    expect(result.plan[0].actionId).toBe("REPRICE_REQUEST");
  });

  it("returns grounded template issue questions for Sana", async () => {
    const response = await issuesPost(new Request("http://local/api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: "sana" }),
    }));
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.source).toBe("template");
    expect(result.suspected_issues).toHaveLength(2);
  });
});
