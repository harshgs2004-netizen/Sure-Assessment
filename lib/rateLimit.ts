type Bucket = { startedAt: number; count: number };
const buckets = new Map<string, Bucket>();

/** Process-local guard for demo routes; production multi-instance deployments should use a shared limiter. */
export function rateLimit(request: Request, route: string, limit = 60, windowMs = 60_000): Response | undefined {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const client = request.headers.get("x-real-ip") ?? forwarded ?? "unknown";
  const key = `${route}:${client}`;
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || now - bucket.startedAt >= windowMs) {
    bucket = { startedAt: now, count: 0 };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (buckets.size > 1000) {
    for (const [existingKey, existing] of buckets) if (now - existing.startedAt >= windowMs) buckets.delete(existingKey);
  }
  if (bucket.count <= limit) return undefined;
  const retryAfter = Math.max(1, Math.ceil((bucket.startedAt + windowMs - now) / 1000));
  return Response.json({ error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a moment and try again." } }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
}
