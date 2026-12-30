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

export function createOtp(slug: string, token: string, purpose: OtpPurpose, email: string) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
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
  if (!record) return { ok: false as const, error: "No OTP requested. Tap verify again." };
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
  if (record.code !== code.trim()) {
    persist();
    return { ok: false as const, error: "Wrong OTP. Try again." };
  }
  store().delete(key(slug, token, purpose));
  persist();
  return { ok: true as const };
}
