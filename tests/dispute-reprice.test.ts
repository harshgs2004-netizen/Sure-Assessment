import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as disputePost } from "../app/api/dispute/route";
import { POST as repricePost } from "../app/api/reprice/route";
import { analyseReport } from "../lib/analyse";
import { disputeLetter, repriceLetter } from "../lib/ai/drafts";
import { validateDraftText } from "../lib/ai/validate";
import { loadPersonas } from "../lib/personas";

const personas = loadPersonas();
const { getDbMock } = vi.hoisted(() => ({ getDbMock: vi.fn() }));

vi.mock("../lib/db", () => ({ getDb: getDbMock }));

beforeEach(() => getDbMock.mockReset());

describe("dispute and reprice safeguards", () => {
  it("requires explicit confirmation before a dispute request", async () => {
    const finding = analyseReport(personas.sana).findings.find((item) => item.confidence === "possible")!;
    const response = await disputePost(new Request("http://local/api/dispute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: "sana", findingId: finding.id, confirmed: false, userEvidence: { incorrect: "Wrong status", correct: "Closed" } }),
    }));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("CONFIRMATION_REQUIRED");
  });

  it("rejects a confirmed dispute when the report response was not saved as incorrect", async () => {
    getDbMock.mockResolvedValue({ collection: () => ({ findOne: vi.fn().mockResolvedValue(null) }) });
    const finding = analyseReport(personas.sana).findings.find((item) => item.confidence === "possible")!;
    const response = await disputePost(new Request("http://local/api/dispute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: "sana", findingId: finding.id, confirmed: true, userEvidence: { incorrect: "Status appears wrong", correct: "Please verify the correct status" } }),
    }));
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("DISPUTE_PRECONDITION");
  });

  it("blocks reprice requests when finance has no opportunity", async () => {
    const response = await repricePost(new Request("http://local/api/reprice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId: "rohan" }),
    }));
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("REPRICE_NOT_AVAILABLE");
  });

  it("uses a grounded deterministic draft when Gemini is unavailable", async () => {
    const meera = personas.meera;
    const draft = await repriceLetter(meera);
    expect(draft?.source).toBe("template");
    expect(draft?.text).toContain("The lender makes the final decision");
    const loan = meera.profile.homeLoan!;
    const allowedFacts = {
      currentRatePct: loan.currentRatePct,
      bandRatePct: analyseReport(meera).finance.reprice?.bandRatePct,
      gapPct: analyseReport(meera).finance.reprice?.gapPct,
      score: meera.score,
      reportDate: meera.reportDate,
      lender: loan.lender,
      loanRefMasked: meera.accounts.find((account) => account.type === "HOME_LOAN")?.accountNumberMasked,
    };
    expect(() => validateDraftText(draft!.text, allowedFacts)).not.toThrow();
  });

  it("keeps dispute fallback numbers grounded in report and user evidence", async () => {
    const sana = personas.sana;
    const finding = analyseReport(sana).findings.find((item) => item.confidence === "possible" && item.accountId)!;
    const account = sana.accounts.find((item) => item.id === finding.accountId)!;
    const evidence = { incorrect: "The closed account still shows a balance", correct: "The balance should be zero" };
    const draft = await disputeLetter(sana, finding, evidence);
    expect(draft.source).toBe("template");
    expect(draft.text).toContain(account.accountNumberMasked);
    const allowedFacts = {
      accountRef: account.accountNumberMasked,
      lender: account.lender,
      reportDate: sana.reportDate,
      issue: finding.title,
      reportedStatus: account.status,
      reportedBalance: account.currentBalance,
      ...evidence,
    };
    expect(() => validateDraftText(draft.text, allowedFacts)).not.toThrow();
  });
});
