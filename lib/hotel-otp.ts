import { createHash, randomInt, timingSafeEqual } from "crypto";
import { normalizeGuestPhone, parseGuestContact } from "@/lib/hotel-contact";
import { readSharedJson, sharedRevision, writeSharedJson } from "@/lib/shared-store";

export type OtpPurpose = "checkin" | "order";

type OtpRecord = {
  code: string;
  purpose: OtpPurpose;
  email: string;
  expiresAt: number;
  tries: number;
};

const globalStore = globalThis as typeof globalThis & {
  __hotelOtpStore?: Map<string, OtpRecord>;
  __hotelOtpRev?: string;
};

function store() {
  const rev = sharedRevision("hotel-otp.json");
  if (!globalStore.__hotelOtpStore || globalStore.__hotelOtpRev !== rev) {
    const map = new Map<string, OtpRecord>();
    const rows = readSharedJson<Record<string, OtpRecord>>("hotel-otp.json");
    if (rows && typeof rows === "object") {
      for (const [id, record] of Object.entries(rows)) {
        if (record && typeof record.code === "string") map.set(id, record);
      }
    }
    globalStore.__hotelOtpStore = map;
    globalStore.__hotelOtpRev = rev;
  }
  return globalStore.__hotelOtpStore;
}

function persist() {
  writeSharedJson("hotel-otp.json", Object.fromEntries(store()), 0o600);
  globalStore.__hotelOtpRev = sharedRevision("hotel-otp.json");
}

function key(slug: string, token: string, purpose: OtpPurpose) {
  return `${slug}:${token}:${purpose}`;
}

function safeEqual(a: string, b: string) {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

export function matchBookingContact(
  raw: string,
  booking: { guestEmail: string; guestPhone: string },
) {
  const parsed = parseGuestContact(raw);
  if (!parsed.ok) return parsed;
  const savedEmail = String(booking.guestEmail || "").trim().toLowerCase();
  if (!savedEmail || !savedEmail.includes("@")) {
    return {
      ok: false as const,
      error: "No email is saved on this booking. Please contact reception.",
    };
  }
  if (parsed.kind === "email") {
    if (!safeEqual(parsed.value, savedEmail)) {
      return {
        ok: false as const,
        error: "That email or mobile number does not match this booking.",
      };
    }
    return { ok: true as const, matchedBy: "email" as const };
  }
  const savedPhone = normalizeGuestPhone(String(booking.guestPhone || ""));
  if (!/^\d{10}$/.test(savedPhone) || !safeEqual(parsed.value, savedPhone)) {
    return {
      ok: false as const,
      error: "That email or mobile number does not match this booking.",
    };
  }
  return { ok: true as const, matchedBy: "phone" as const };
}

export function createOtp(slug: string, token: string, purpose: OtpPurpose, email: string) {
  const code = String(randomInt(100000, 1000000));
  store().set(key(slug, token, purpose), {
    code,
    purpose,
    email,
    expiresAt: Date.now() + 10 * 60 * 1000,
    tries: 0,
  });
  persist();
  return code;
}

export function verifyOtp(slug: string, token: string, purpose: OtpPurpose, code: string) {
  const record = store().get(key(slug, token, purpose));
  if (!record) return { ok: false as const, error: "No OTP requested. Request a new OTP." };
  if (Date.now() > record.expiresAt) {
    store().delete(key(slug, token, purpose));
    persist();
    return { ok: false as const, error: "OTP expired. Request a new one." };
  }
  record.tries += 1;
  if (record.tries > 5) {
    store().delete(key(slug, token, purpose));
    persist();
    return { ok: false as const, error: "Too many tries. Request a new OTP." };
  }
  if (!safeEqual(record.code, code.trim())) {
    persist();
    return { ok: false as const, error: "Wrong OTP. Try again." };
  }
  store().delete(key(slug, token, purpose));
  persist();
  return { ok: true as const };
}
