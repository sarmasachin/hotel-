export type GuestContactParsed =
  | { ok: true; kind: "email"; value: string }
  | { ok: true; kind: "phone"; value: string }
  | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeGuestPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export function parseGuestContact(raw: string): GuestContactParsed {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Enter the email or mobile number used for this booking." };
  }
  if (trimmed.includes("@")) {
    const email = trimmed.toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return { ok: false, error: "Enter a valid email address." };
    }
    return { ok: true, kind: "email", value: email };
  }
  const phone = normalizeGuestPhone(trimmed);
  if (!/^\d{10}$/.test(phone)) {
    return { ok: false, error: "Enter a valid email or 10-digit mobile number." };
  }
  return { ok: true, kind: "phone", value: phone };
}
