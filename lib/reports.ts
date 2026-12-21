import { getDb } from "./db";
import { getPersona } from "./personas";
import { ReportSchema, type Report } from "./schema";

/** Loads a bundled sample or an uploaded report by its stable report ID. */
export async function getReport(reportId: string): Promise<Report | undefined> {
  const persona = getPersona(reportId);
  if (persona) return persona;
  try {
    const document = await (await getDb()).collection<Report>("reports").findOne({ _id: reportId });
    if (!document) return undefined;
    const parsed = ReportSchema.safeParse(document);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}
