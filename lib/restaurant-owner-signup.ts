import { getDemoHotelMeta } from "@/lib/hotel-store";
import { setOwnerSettings, isValidUpiId } from "@/lib/owner-settings";
import { getDemoRestaurantName } from "@/lib/demo-menu";
import {
  createRestaurantOwnerAccount,
  createRestaurantStaff,
  removeRestaurantAccountsForSlug,
} from "@/lib/restaurant-staff";
import { removeRestaurantPlace, saveRestaurantPlace } from "@/lib/restaurant-places";
import { signupFieldsForError, validateRestaurantSignup } from "@/lib/auth-validate";
import { qorMenuMailReady, sendSignupCodeEmail } from "@/lib/auth-mail";
import { isDisposableEmail } from "@/lib/disposable-email";
import { emailDomainAcceptsMail } from "@/lib/email-mx";
import { readStaffCredentialsFile, sealStaffPassword } from "@/lib/staff-auth";
import { clearPendingSignup, newSignupCode, savePendingSignup, verifyPendingSignup } from "@/lib/signup-pending";

const RESERVED = new Set([
  "annapurna",
  "himalayan-roost",
  "login",
  "api",
  "owner",
  "kitchen",
  "reception",
  "waiter",
  "hotel-owner",
  "hotel-signup",
  "restaurant-signup",
  "front-desk",
  "room-service",
  "housekeeping",
]);

function restaurantSignupBlocked(email: string, slug: string) {
  const file = readStaffCredentialsFile();
  if (file?.accounts.some((entry) => entry.email === email)) {
    return { ok: false as const, error: "That email already exists.", fields: { email: "That email already exists." } };
  }
  if (RESERVED.has(slug) || getDemoRestaurantName(slug) || getDemoHotelMeta(slug)) {
    return {
      ok: false as const,
      error: "That restaurant link is already used.",
      fields: { slug: "That restaurant link is already used." },
    };
  }
  return null;
}

export async function startRestaurantOwnerSignup(input: {
  ownerName?: string;
  email?: string;
  password?: string;
  restaurantName?: string;
  slug?: string;
  upiId?: string;
}) {
  const checked = validateRestaurantSignup(input);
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
  const blocked = restaurantSignupBlocked(data.email, data.slug);
  if (blocked) return blocked;
  const upiId = data.upiId || `${data.slug}.demo@upi`;
  if (!isValidUpiId(upiId)) {
    return { ok: false as const, error: "Enter a valid UPI ID.", fields: { upiId: "Enter a valid UPI ID." } };
  }

  const secret = sealStaffPassword(data.password);
  const code = newSignupCode();
  savePendingSignup(
    {
      venue: "restaurant",
      email: data.email,
      salt: secret.salt,
      hash: secret.hash,
      ownerName: data.ownerName,
      placeName: data.restaurantName,
      slug: data.slug,
      upiId,
    },
    code,
  );
  try {
    const mail = await sendSignupCodeEmail(data.email, code, "restaurant");
    if (!mail.sent) {
      clearPendingSignup("restaurant", data.email);
      return { ok: false as const, error: "Could not send the OTP email. Try again later." };
    }
  } catch {
    clearPendingSignup("restaurant", data.email);
    return { ok: false as const, error: "Could not send the OTP email. Try again later." };
  }
  return {
    ok: true as const,
    pending: true as const,
    email: data.email,
  };
}

export function finishRestaurantOwnerSignup(email: string, code: string) {
  const verified = verifyPendingSignup("restaurant", email, code);
  if (!verified.ok) return verified;
  const pending = verified.pending;
  const blocked = restaurantSignupBlocked(pending.email, pending.slug);
  if (blocked) return blocked;
  const upiId = pending.upiId || `${pending.slug}.demo@upi`;

  saveRestaurantPlace({ slug: pending.slug, name: pending.placeName, upiId });
  const owner = createRestaurantOwnerAccount({
    slug: pending.slug,
    email: pending.email,
    name: pending.ownerName,
    salt: pending.salt,
    hash: pending.hash,
  });
  if (!owner.ok) {
    removeRestaurantPlace(pending.slug);
    return { ...owner, fields: signupFieldsForError(owner.error) };
  }

  const staff: Array<{ email: string; role: string }> = [];
  const roles = [
    { role: "kitchen", email: `kitchen@${pending.slug}.demo`, name: `${pending.placeName} kitchen` },
    { role: "reception", email: `reception@${pending.slug}.demo`, name: `${pending.placeName} reception` },
    { role: "waiter", email: `waiter@${pending.slug}.demo`, name: `${pending.placeName} waiter` },
  ] as const;
  for (const entry of roles) {
    const created = createRestaurantStaff({
      slug: pending.slug,
      email: entry.email,
      name: entry.name.slice(0, 60),
      role: entry.role,
    });
    if (!created.ok) {
      removeRestaurantAccountsForSlug(pending.slug);
      removeRestaurantPlace(pending.slug);
      return { ok: false as const, error: created.error };
    }
    staff.push({ email: created.staff.email, role: entry.role });
  }

  setOwnerSettings(pending.slug, { name: pending.placeName, upiId, gstPercent: 5, open: true });
  return {
    ok: true as const,
    restaurant: { slug: pending.slug, name: pending.placeName },
    owner: { email: owner.email, slug: pending.slug, name: pending.ownerName },
    staff,
  };
}
