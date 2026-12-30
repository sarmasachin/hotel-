type Bucket = { hits: number[]; };

const globalStore = globalThis as typeof globalThis & {
  __hotelRateLimit?: Map<string, Bucket>;
};

function store() {
  if (!globalStore.__hotelRateLimit) globalStore.__hotelRateLimit = new Map();
  return globalStore.__hotelRateLimit;
}

function pruneBucket(key: string, windowMs: number) {
  const now = Date.now();
  const bucket = store().get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  store().set(key, bucket);
  return { now, bucket };
}

function limitedResult(bucket: Bucket, now: number, windowMs: number) {
  const oldest = bucket.hits[0] ?? now;
  const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
  return { ok: false as const, retryAfterSec };
}

/** Sliding-window rate limit. Point 5 — OTP / guess brute-force brake. */
export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const { now, bucket } = pruneBucket(key, windowMs);
  if (bucket.hits.length >= limit) return limitedResult(bucket, now, windowMs);
  bucket.hits.push(now);
  store().set(key, bucket);
  return { ok: true as const };
}

/** Check a limit without counting this request. */
export function peekRateLimit(key: string, limit: number, windowMs: number) {
  const { now, bucket } = pruneBucket(key, windowMs);
  if (bucket.hits.length >= limit) return limitedResult(bucket, now, windowMs);
  return { ok: true as const };
}

export function recordRateLimitHit(key: string, windowMs: number) {
  const { bucket } = pruneBucket(key, windowMs);
  bucket.hits.push(Date.now());
  store().set(key, bucket);
}

export function clearRateLimit(key: string) {
  store().delete(key);
}

export function clientKeyFromRequest(request: Request) {
  const parts =
    request.headers
      .get("x-forwarded-for")
      ?.split(",")
      .map((part) => part.trim())
      .filter(Boolean) || [];
  const real = request.headers.get("x-real-ip")?.trim();
  if (process.env.NODE_ENV === "production") {
    // The trusted proxy appends the connecting address at the end.
    return parts.at(-1) || real || "unknown";
  }
  return parts[0] || real || "local";
}

export function rateLimitedJson(retryAfterSec: number) {
  return Response.json(
    { ok: false, error: "Too many attempts. Try again later." },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSec) },
    },
  );
}
