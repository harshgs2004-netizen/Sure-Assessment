import { describe, expect, it } from "vitest";
import { readUploadResponse } from "../components/UploadReport";

describe("upload response handling", () => {
  it("returns valid successful upload data", async () => {
    await expect(readUploadResponse(Response.json({ reportId: "report-1", parseWarnings: [] }))).resolves.toEqual({ reportId: "report-1", parseWarnings: [] });
  });

  it("shows an actionable message for empty non-JSON server errors", async () => {
    await expect(readUploadResponse(new Response(null, { status: 500 }))).rejects.toThrow("unreadable response (HTTP 500)");
  });

  it("shows the server message for structured errors", async () => {
    await expect(readUploadResponse(Response.json({ error: { message: "Choose a PDF." } }, { status: 422 }))).rejects.toThrow("Choose a PDF.");
  });
});
