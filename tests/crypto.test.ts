import { afterEach, describe, expect, it } from "vitest";
import { decryptJson, encryptJson } from "../lib/crypto";

const originalKey = process.env.APP_ENCRYPTION_KEY;
afterEach(() => {
  if (originalKey === undefined) delete process.env.APP_ENCRYPTION_KEY;
  else process.env.APP_ENCRYPTION_KEY = originalKey;
});

describe("encrypted report storage", () => {
  it("round trips JSON and rejects tampered ciphertext", () => {
    process.env.APP_ENCRYPTION_KEY = Buffer.alloc(32, 13).toString("base64");
    const encrypted = encryptJson({ findingResponse: "not_recognised", accountNumber: "****1234" });
    expect(encrypted.ciphertext).not.toContain("not_recognised");
    expect(decryptJson(encrypted)).toEqual({ findingResponse: "not_recognised", accountNumber: "****1234" });
    expect(() => decryptJson({ ...encrypted, ciphertext: `${encrypted.ciphertext.slice(0, -4)}AAAA` })).toThrow();
  });

  it("requires a valid 32-byte key", () => {
    process.env.APP_ENCRYPTION_KEY = "invalid";
    expect(() => encryptJson({})).toThrow(/32-byte/);
  });
});
