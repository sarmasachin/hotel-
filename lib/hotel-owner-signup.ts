import { signupFieldsForError, validateHotelSignup } from "@/lib/auth-validate";
import { qorMenuMailReady, sendSignupCodeEmail } from "@/lib/auth-mail";
import { isDisposableEmail } from "@/lib/disposable-email";
import { emailDomainAcceptsMail } from "@/lib/email-mx";
import { startOwnerTrial } from "@/lib/hotel-owner-billing";
import { createOwnerHotel } from "@/lib/hotel-owner-hotels";
import { deleteExtraHotel } from "@/lib/hotel-properties";
import { getDemoHotelMeta, unregisterHotelProperty } from "@/lib/hotel-store";
import {
  createHotelOwnerAccount,
  removeHotelOwnerForSlug,
  removeHotelStaffForSlug,
} from "@/lib/hotel-staff-admin";
import { readStaffCredentialsFile, sealStaffPassword } from "@/lib/staff-auth";
import { clearPendingSignup, newSignupCode, savePendingSignup, verifyPendingSignup } from "@/lib/signup-pending";

const RESERVED = new Set([
  "himalayan-roost",
  "annapurna",
  "login",
  "api",
  "hotel-owner",
  "front-desk",
  "room-service",
  "housekeeping",
  "owner",
  "kitchen",
  "reception",
  "waiter",
]);

function hotelSignupBlocked(email: string, slug: string) {
  const file = readStaffCredentialsFile();
  if (file?.accounts.some((entry) => entry.email === email)) {
    return { ok: false as const, error: "That email already exists.", fields: { email: "That email already exists." } };
  }
  if (RESERVED.has(slug) || getDemoHotelMeta(slug)) {
    return { ok: false as const, error: "That hotel link is already used.", fields: { slug: "That hotel link is already used." } };
  }
  return null;
}

export async function startHotelOwnerSignup(input: {
  ownerName?: string;
  email?: string;
  password?: string;
  hotelName?: string;
  slug?: string;
  reception?: string;
  phone?: string;
  address?: string;
}) {
  const checked = validateHotelSignup(input);
  if (!checked.ok) return checked;
  const data = checked.data;
  if (isDisposableEmail(data.email) || !(await emailDomainAcceptsMail(data.email))) {
    return {
      ok: false as const,
      error: "Use a permanent email address. Temporary email is not allowed.",
      fields: { email: "Use a permanent email address. Temporary email is not allowed." },
    };
  }
  if (!qorMenuMailReady()) {
    return { ok: false as const, error: "Signup email is not configured on this server." };
  }
  const blocked = hotelSignupBlocked(data.email, data.slug);
  if (blocked) return blocked;

  const secret = sealStaffPassword(data.password);
  const code = newSignupCode();
  savePendingSignup(
    {
      venue: "hotel",
      email: data.email,
      salt: secret.salt,
      hash: secret.hash,
      ownerName: data.ownerName,
      placeName: data.hotelName,
      slug: data.slug,
      reception: data.reception,
      phone: data.phone,
      address: data.address,
    },
    code,
  );
  try {
    const mail = await sendSignupCodeEmail(data.email, code, "hotel");
    if (!mail.sent) {
      clearPendingSignup("hotel", data.email);
      return { ok: false as const, error: "Could not send the OTP email. Try again later." };
    }
  } catch {
    clearPendingSignup("hotel", data.email);
    return { ok: false as const, error: "Could not send the OTP email. Try again later." };
  }
  return {
    ok: true as const,
    pending: true as const,
    email: data.email,
  };
}

export function finishHotelOwnerSignup(email: string, code: string) {
  const verified = verifyPendingSignup("hotel", email, code);
  if (!verified.ok) return verified;
  const pending = verified.pending;
  const blocked = hotelSignupBlocked(pending.email, pending.slug);
  if (blocked) return blocked;

  const hotel = createOwnerHotel({
    ownerEmail: pending.email,
    name: pending.placeName,
    slug: pending.slug,
    reception: pending.reception,
    phone: pending.phone,
    address: pending.address,
  });
  if (!hotel.ok) return { ...hotel, fields: signupFieldsForError(hotel.error) };

  const owner = createHotelOwnerAccount({
    slug: hotel.hotel.slug,
    email: pending.email,
    name: pending.ownerName,
    salt: pending.salt,
    hash: pending.hash,
  });
  if (!owner.ok) {
    unregisterHotelProperty(hotel.hotel.slug);
    deleteExtraHotel(hotel.hotel.slug);
    removeHotelStaffForSlug(hotel.hotel.slug);
    removeHotelOwnerForSlug(hotel.hotel.slug);
    return { ...owner, fields: signupFieldsForError(owner.error) };
  }

  startOwnerTrial(pending.email);
  return {
    ok: true as const,
    hotel: hotel.hotel,
    owner: { email: owner.email, slug: owner.slug, name: pending.ownerName },
    staff: hotel.staff.map((entry) => ({ email: entry.email, role: entry.role })),
  };
}
