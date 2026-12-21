import type { GoogleGenAI } from "@google/genai" with { "resolution-mode": "import" };

let cachedClient: GoogleGenAI | undefined;

export const AI_MODEL_FAST = process.env.GEMINI_MODEL_FAST ?? "gemini-3.5-flash-lite";
export const AI_MODEL_STRONG = process.env.GEMINI_MODEL_STRONG ?? "gemini-3.5-flash-lite";

export async function getGeminiClient(): Promise<GoogleGenAI> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");
  if (!cachedClient) {
    const { GoogleGenAI: GeminiClient } = await import("@google/genai");
    cachedClient = new GeminiClient({ apiKey });
  }
  return cachedClient;
}

/** Reads generated chunks in full; callers validate the completed JSON before showing it. */
export async function generateStructuredText(
  prompt: string,
  responseJsonSchema?: Record<string, unknown>,
  model = AI_MODEL_FAST,
): Promise<string> {
  const client = await getGeminiClient();
  const stream = await client.models.generateContentStream({
    model,
    contents: prompt,
    config: {
      maxOutputTokens: 1400,
      responseMimeType: "application/json",
      ...(responseJsonSchema ? { responseJsonSchema } : {}),
    },
  });
  let output = "";
  for await (const chunk of stream) output += chunk.text ?? "";
  return output;
}
