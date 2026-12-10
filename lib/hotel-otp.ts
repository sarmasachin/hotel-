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
};

function store() {
  if (!globalStore.__hotelOtpStore) globalStore.__hotelOtpStore = new Map();
  return globalStore.__hotelOtpStore;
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
  return code;
}

export function verifyOtp(slug: string, token: string, purpose: OtpPurpose, code: string) {
  const record = store().get(key(slug, token, purpose));
  if (!record) return { ok: false as const, error: "No OTP requested. Tap verify again." };
  if (Date.now() > record.expiresAt) {
    store().delete(key(slug, token, purpose));
    return { ok: false as const, error: "OTP expired. Request a new one." };
  }
  record.tries += 1;
  if (record.tries > 5) {
    store().delete(key(slug, token, purpose));
    return { ok: false as const, error: "Too many tries. Request a new OTP." };
  }
  if (record.code !== code.trim()) return { ok: false as const, error: "Wrong OTP. Try again." };
  store().delete(key(slug, token, purpose));
  return { ok: true as const };
}
