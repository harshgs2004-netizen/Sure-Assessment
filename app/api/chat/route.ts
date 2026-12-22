import { z } from "zod";
import { getDb } from "../../../lib/db";
import { decryptJson, encryptJson, type EncryptedValue } from "../../../lib/crypto";
import { getReport } from "../../../lib/reports";
import { answerCreditQuestion, type ChatTurn } from "../../../lib/chat/answer";
import { answerWithModel } from "../../../lib/chat/model";
import { rateLimit } from "../../../lib/rateLimit";

export const runtime = "nodejs";
const RequestSchema = z.object({
  reportId: z.string().min(1).max(160),
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(1400) })).max(16).optional(),
});

export async function GET(request: Request) {
  const limited = rateLimit(request, "chat-history", 30);
  if (limited) return limited;
  const reportId = new URL(request.url).searchParams.get("reportId") ?? "";
  if (!reportId || reportId.length > 160) return Response.json({ error: { code: "INVALID_REQUEST", message: "A valid reportId is required." } }, { status: 400 });
  const report = await getReport(reportId);
  if (!report) return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this report." } }, { status: 404 });
  if (report.source !== "pdf") return Response.json({ messages: [] });
  try {
    const entries = await (await getDb()).collection<{ createdAt: Date; encrypted: EncryptedValue }>("chat_messages")
      .find({ reportId: report._id }, { projection: { createdAt: 1, encrypted: 1 } })
      .sort({ createdAt: -1 }).limit(8).toArray();
    const messages = entries.reverse().flatMap((entry) => {
      try {
        const value = decryptJson<{ user: string; assistant: string }>(entry.encrypted);
        return [{ role: "user" as const, text: value.user }, { role: "assistant" as const, text: value.assistant }];
      } catch { return []; }
    });
    return Response.json({ messages });
  } catch {
    return Response.json({ error: { code: "CHAT_STORAGE_UNAVAILABLE", message: "We could not load this chat right now." } }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "chat", 20);
  if (limited) return limited;
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ error: { code: "INVALID_JSON", message: "Send a JSON request body." } }, { status: 400 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: { code: "INVALID_REQUEST", message: "Send a reportId and a message of up to 2,000 characters." } }, { status: 400 });
  const report = await getReport(parsed.data.reportId);
  if (!report) return Response.json({ error: { code: "REPORT_NOT_FOUND", message: "We could not find this report." } }, { status: 404 });
  const history = (parsed.data.history ?? []) as ChatTurn[];
  const deterministic = answerCreditQuestion(report, parsed.data.message, history);
  const reply = await answerWithModel(report, parsed.data.message, history, deterministic);
  if (report.source === "pdf") {
    try {
      const db = await getDb();
      await db.collection("chat_messages").insertOne({
        reportId: report._id,
        createdAt: new Date(),
        encrypted: encryptJson({ user: parsed.data.message, assistant: reply.answer, kind: reply.kind }),
      });
    } catch {
      return Response.json({ error: { code: "CHAT_STORAGE_UNAVAILABLE", message: "The reply was calculated, but we could not securely save this chat. Try again later." } }, { status: 503 });
    }
  }
  return Response.json(reply);
}
