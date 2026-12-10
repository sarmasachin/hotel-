type Bucket = { hits: number[]; };

const globalStore = globalThis as typeof globalThis & {
  __hotelRateLimit?: Map<string, Bucket>;
};

function store() {
  if (!globalStore.__hotelRateLimit) globalStore.__hotelRateLimit = new Map();
  return globalStore.__hotelRateLimit;
}

/** Sliding-window rate limit. Point 5 — OTP / guess brute-force brake. */
export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = store().get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    store().set(key, bucket);
    return { ok: false as const, retryAfterSec };
  }
  bucket.hits.push(now);
  store().set(key, bucket);
  return { ok: true as const };
}

export function clientKeyFromRequest(request: Request) {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = request.headers.get("x-real-ip")?.trim();
  return fwd || real || "local";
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
