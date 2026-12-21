import arjunData from "../data/personas/arjun.json";
import meeraData from "../data/personas/meera.json";
import rohanData from "../data/personas/rohan.json";
import sanaData from "../data/personas/sana.json";
import vikramData from "../data/personas/vikram.json";
import { ReportSchema, type Report } from "./schema";

const rawPersonas: Record<string, unknown> = {
  rohan: rohanData,
  meera: meeraData,
  arjun: arjunData,
  sana: sanaData,
  vikram: vikramData,
};

/** Parses every bundled persona and reports its file key with validation issues. */
export function loadPersonas(): Record<string, Report> {
  return Object.fromEntries(
    Object.entries(rawPersonas).map(([id, candidate]) => {
      return [id, parsePersona(id, candidate)];
    }),
  );
}

export function parsePersona(id: string, candidate: unknown): Report {
  const result = ReportSchema.safeParse(candidate);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".") || "report"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Persona "${id}" is invalid: ${issues}`);
  }
  return result.data;
}

export function getPersona(id: string): Report | undefined {
  return loadPersonas()[id];
}
