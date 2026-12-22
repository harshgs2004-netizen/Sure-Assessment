import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE as deleteReport } from "../app/api/reports/[id]/route";
import { PATCH as patchAction } from "../app/api/actions/[id]/route";

const { getDbMock, getReportStateMock, saveAnalysisStateMock, updateOneMock, deleteOneMock, deleteManyMock, findMock, toArrayMock } = vi.hoisted(() => ({
  getDbMock: vi.fn(), getReportStateMock: vi.fn(), saveAnalysisStateMock: vi.fn(), updateOneMock: vi.fn(), deleteOneMock: vi.fn(), deleteManyMock: vi.fn(), findMock: vi.fn(), toArrayMock: vi.fn(),
}));
vi.mock("../lib/db", () => ({ getDb: getDbMock }));
vi.mock("../lib/reports", () => ({ getReportState: getReportStateMock, saveAnalysisState: saveAnalysisStateMock }));

beforeEach(() => {
  getDbMock.mockReset(); getReportStateMock.mockReset(); saveAnalysisStateMock.mockReset();
  updateOneMock.mockReset(); deleteOneMock.mockReset(); deleteManyMock.mockReset(); findMock.mockReset(); toArrayMock.mockReset();
  toArrayMock.mockResolvedValue([{ hash: "h", mode: "plan" }]);
  findMock.mockReturnValue({ toArray: toArrayMock });
  getDbMock.mockResolvedValue({ collection: () => ({ updateOne: updateOneMock, deleteOne: deleteOneMock, deleteMany: deleteManyMock, updateMany: updateOneMock, find: findMock }) });
});

const state = {
  report: { _id: "uploaded-1", source: "pdf", userId: "anonymous", createdAt: new Date().toISOString(), reportDate: "2026-05-15", bureau: "CIBIL", score: 720, profile: { name: "Synthetic" }, accounts: [], enquiries: [] },
  analysis: { factors: [], findingsHash: "hash", findings: [], finance: {}, actions: [{ id: "PAYDOWN-a", type: "PAYDOWN", params: {}, scoreImpact: [1, 2], effort: 2, urgency: 1, priority: 1, status: "todo", updatedAt: new Date().toISOString() }] },
};

describe("persisted dashboard progress routes", () => {
  it("saves an action status into its analysis snapshot", async () => {
    getReportStateMock.mockResolvedValue(state);
    const response = await patchAction(new Request("http://local", { method: "PATCH", body: JSON.stringify({ reportId: "uploaded-1", status: "done" }) }), { params: Promise.resolve({ id: "PAYDOWN-a" }) });
    expect(response.status).toBe(200);
    expect(saveAnalysisStateMock.mock.calls[0][1].actions[0].status).toBe("done");
  });

  it("deletes the report and its derived collections", async () => {
    getReportStateMock.mockResolvedValue(state);
    const response = await deleteReport(new Request("http://local", { method: "DELETE" }), { params: Promise.resolve({ id: "uploaded-1" }) });
    expect(response.status).toBe(200);
    expect(deleteOneMock).toHaveBeenCalledWith({ _id: "uploaded-1" });
    expect(deleteManyMock).toHaveBeenCalledTimes(4);
    expect(deleteManyMock).toHaveBeenCalledWith({ reportId: "uploaded-1" });
    expect(updateOneMock).toHaveBeenCalledWith({ reportIds: "uploaded-1" }, { $pull: { reportIds: { $eq: "uploaded-1" } } });
  });
});
