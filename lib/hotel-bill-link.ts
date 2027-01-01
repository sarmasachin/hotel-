import { createHmac, timingSafeEqual } from "crypto";
import { sessionSecret } from "@/lib/staff-credentials";

export type BillPdfLinkPayload = {
  slug: string;
  billId?: string;
  token?: string;
  exp: number;
};

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function signPayload(encoded: string) {
  return createHmac("sha256", sessionSecret()).update(`billpdf:${encoded}`).digest("base64url");
}

export function createBillPdfShareParams(input: {
  slug: string;
  billId?: string | null;
  token?: string | null;
  ttlMs?: number;
}) {
  const slug = String(input.slug || "").trim().toLowerCase();
  const billId = String(input.billId || "").trim() || undefined;
  const token = String(input.token || "").trim() || undefined;
  if (!slug || (!billId && !token)) return null;
  const payload: BillPdfLinkPayload = {
    slug,
    ...(billId ? { billId } : {}),
    ...(token ? { token } : {}),
    exp: Date.now() + (input.ttlMs ?? DEFAULT_TTL_MS),
  };
  const p = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const s = signPayload(p);
  return { p, s, exp: payload.exp };
}

export function createBillPdfShareUrl(
  origin: string,
  input: { slug: string; billId?: string | null; token?: string | null; ttlMs?: number },
) {
  const params = createBillPdfShareParams(input);
  if (!params) return "";
  const base = origin.replace(/\/+$/, "");
  return `${base}/api/public/bill-pdf?p=${encodeURIComponent(params.p)}&s=${encodeURIComponent(params.s)}`;
}

export function verifyBillPdfShareParams(
  p: string | null | undefined,
  s: string | null | undefined,
): BillPdfLinkPayload | null {
  if (!p || !s || p.length > 512 || s.length > 128) return null;
  const expected = signPayload(p);
  try {
    const left = Buffer.from(s);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
    const raw = JSON.parse(Buffer.from(p, "base64url").toString("utf8")) as Partial<BillPdfLinkPayload>;
    const slug = typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
    const billId = typeof raw.billId === "string" ? raw.billId.trim() : undefined;
    const token = typeof raw.token === "string" ? raw.token.trim() : undefined;
    const exp = Number(raw.exp || 0);
    if (!slug || (!billId && !token) || !Number.isFinite(exp) || exp < Date.now()) return null;
    return { slug, billId, token, exp };
  } catch {
    return null;
  }
}
