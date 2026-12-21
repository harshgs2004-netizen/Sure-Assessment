import { describe, expect, it } from "vitest";
import { rateLimit } from "../lib/rateLimit";

describe("API rate limits", () => {
  it("allows requests up to the route limit and returns a retry hint after it", async () => {
    const request = () => new Request("http://local", { headers: { "x-real-ip": "192.0.2.40" } });
    expect(rateLimit(request(), "test-route", 2)).toBeUndefined();
    expect(rateLimit(request(), "test-route", 2)).toBeUndefined();
    const blocked = rateLimit(request(), "test-route", 2);
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("Retry-After")).toBeTruthy();
  });
});
