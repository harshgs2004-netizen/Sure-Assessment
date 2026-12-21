export type MaskResult = { value: unknown; unmaskMap: Record<string, string> };

function replaceSecrets(text: string, secrets: string[], unmaskMap: Record<string, string>): string {
  let result = text;
  const uniqueSecrets = [...new Set(secrets.filter((secret) => secret.trim().length > 2))]
    .sort((left, right) => right.length - left.length);
  for (const secret of uniqueSecrets) {
    const token = `[REDACTED_${Object.keys(unmaskMap).length + 1}]`;
    if (!result.includes(secret)) continue;
    unmaskMap[token] = secret;
    result = result.split(secret).join(token);
  }
  result = result
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[PAN]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[EMAIL]")
    .replace(/\b(?:\+?91[-\s]?)?[6-9]\d{9}\b/g, "[PHONE]")
    .replace(/\b\d{9,19}\b/g, "[ACCOUNT OR ID NUMBER]")
    .replace(/\b\d{1,5}\s+(?:[A-Za-z0-9.'-]+\s+){0,5}(?:street|st\.?|road|rd\.?|avenue|ave\.?|lane|ln\.?|colony|nagar|layout)\b[^,;\n]*/gi, "[ADDRESS]");
  return result;
}

/** Recursively redacts known identifiers before facts are sent to a model. */
export function maskForAI(value: unknown, sensitiveValues: string[] = []): MaskResult {
  const unmaskMap: Record<string, string> = {};
  const visit = (item: unknown): unknown => {
    if (typeof item === "string") return replaceSecrets(item, sensitiveValues, unmaskMap);
    if (Array.isArray(item)) return item.map(visit);
    if (item && typeof item === "object") {
      return Object.fromEntries(Object.entries(item).map(([key, nested]) => [key, visit(nested)]));
    }
    return item;
  };
  return { value: visit(value), unmaskMap };
}

export function unmaskFromServer(text: string, unmaskMap: Record<string, string>): string {
  return Object.entries(unmaskMap).reduce((result, [token, secret]) => result.split(token).join(secret), text);
}
