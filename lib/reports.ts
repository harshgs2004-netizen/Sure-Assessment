import type { Action, Finding, Report } from "./schema";
import type { FinanceSummary, ReportAnalysis } from "./analyse";
import { decryptJson, encryptJson, type EncryptedValue } from "./crypto";
import { getDb } from "./db";
import { getPersona } from "./personas";
import { ReportSchema } from "./schema";

export type AnalysisSnapshot = Pick<ReportAnalysis, "factors" | "findingsHash"> & {
  findings: Finding[];
  finance: FinanceSummary;
  actions: Action[];
};
export type ReportPayload = { report: Report; analysis?: AnalysisSnapshot };
export type ReportState = ReportPayload & { contentHash?: string; parserVersion?: number };

type ReportDocument = {
  _id: string;
  userId: string;
  source: Report["source"];
  createdAt: string;
  updatedAt: string;
  contentHash?: string;
  parserVersion?: number;
  encrypted?: EncryptedValue;
};

/** Loads a bundled sample or decrypts an uploaded report and its latest analysis in one database read. */
export async function getReportState(reportId: string): Promise<ReportState | undefined> {
  const persona = getPersona(reportId);
  if (persona) return { report: persona };
  try {
    const document = await (await getDb()).collection<ReportDocument>("reports").findOne({ _id: reportId });
    if (!document) return undefined;
    if (document.encrypted) {
      const payload = decryptJson<ReportPayload>(document.encrypted);
      const parsed = ReportSchema.safeParse(payload.report);
      if (!parsed.success) return undefined;
      return { ...payload, report: parsed.data, contentHash: document.contentHash, parserVersion: document.parserVersion };
    }
    // Read legacy plaintext documents once so an existing local demo can be re-saved encrypted.
    const legacy = ReportSchema.safeParse(document);
    return legacy.success ? { report: legacy.data, contentHash: document.contentHash, parserVersion: document.parserVersion } : undefined;
  } catch {
    return undefined;
  }
}

export async function getReport(reportId: string): Promise<Report | undefined> {
  return (await getReportState(reportId))?.report;
}

export async function saveReportState(state: ReportState): Promise<void> {
  const db = await getDb();
  const { report } = state;
  const document: ReportDocument = {
    _id: report._id,
    userId: report.userId,
    source: report.source,
    createdAt: report.createdAt,
    updatedAt: new Date().toISOString(),
    ...(state.contentHash ? { contentHash: state.contentHash } : {}),
    ...(state.parserVersion !== undefined ? { parserVersion: state.parserVersion } : {}),
    encrypted: encryptJson({ report, ...(state.analysis ? { analysis: state.analysis } : {}) }),
  };
  await db.collection<ReportDocument>("reports").replaceOne({ _id: report._id }, document, { upsert: true });
}

/** Stores encrypted finding/action copies for indexed collection access and the full dashboard snapshot for one-read reloads. */
export async function saveAnalysisState(reportId: string, analysis: AnalysisSnapshot): Promise<void> {
  const state = await getReportState(reportId);
  if (!state || state.report.source !== "pdf") return;
  await saveReportState({ ...state, analysis });
  const db = await getDb();
  await Promise.all([
    db.collection("findings").updateOne({ reportId: state.report._id }, { $set: { reportId: state.report._id, encrypted: encryptJson(analysis.findings), updatedAt: new Date() } }, { upsert: true }),
    db.collection("actions").updateOne({ reportId: state.report._id }, { $set: { reportId: state.report._id, encrypted: encryptJson(analysis.actions), updatedAt: new Date() } }, { upsert: true }),
  ]);
}

export function asAnalysisSnapshot(analysis: ReportAnalysis): AnalysisSnapshot {
  return { factors: analysis.factors, findingsHash: analysis.findingsHash, findings: analysis.findings, finance: analysis.finance, actions: analysis.actions };
}
