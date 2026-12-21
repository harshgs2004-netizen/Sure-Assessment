import { describe, expect, it } from "vitest";
import { loadPersonas, parsePersona } from "../lib/personas";

describe("persona data contract", () => {
  it("validates all five synthetic personas", () => {
    const personas = loadPersonas();
    expect(Object.keys(personas).sort()).toEqual(["arjun", "meera", "rohan", "sana", "vikram"]);
    expect(personas.rohan.accounts.filter((account) => account.type === "CREDIT_CARD")).toHaveLength(3);
    expect(personas.arjun.enquiries).toHaveLength(6);
    expect(personas.meera.profile.homeLoan?.currentRatePct).toBe(8.9);
  });

  it("reports the persona key and invalid field for malformed input", () => {
    const malformed = { ...loadPersonas().rohan, score: 999 };
    expect(() => parsePersona("broken-sample", malformed)).toThrow(
      'Persona "broken-sample" is invalid: score: Too big: expected number to be <=900',
    );
  });
});
