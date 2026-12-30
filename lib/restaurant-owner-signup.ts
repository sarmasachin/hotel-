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

export function signupRestaurantOwner(input: {
  ownerName?: string;
  email?: string;
  password?: string;
  restaurantName?: string;
  slug?: string;
  upiId?: string;
}) {
  const checked = validateRestaurantSignup(input);
  if (!checked.ok) return checked;
  const { ownerName, email, password, restaurantName, slug } = checked.data;
  const upiId = checked.data.upiId || `${slug}.demo@upi`;

  if (RESERVED.has(slug) || getDemoRestaurantName(slug) || getDemoHotelMeta(slug)) {
    return {
      ok: false as const,
      error: "That restaurant link is already used.",
      fields: { slug: "That restaurant link is already used." },
    };
  }
  if (!isValidUpiId(upiId)) {
    return { ok: false as const, error: "Enter a valid UPI ID.", fields: { upiId: "Enter a valid UPI ID." } };
  }

  saveRestaurantPlace({ slug, name: restaurantName, upiId });
  const owner = createRestaurantOwnerAccount({ slug, email, name: ownerName, password });
  if (!owner.ok) {
    removeRestaurantPlace(slug);
    return { ...owner, fields: signupFieldsForError(owner.error) };
  }

  const staff: Array<{ email: string; role: string; password: string }> = [];
  const roles = [
    { role: "kitchen", email: `kitchen@${slug}.demo`, name: `${restaurantName} kitchen` },
    { role: "reception", email: `reception@${slug}.demo`, name: `${restaurantName} reception` },
    { role: "waiter", email: `waiter@${slug}.demo`, name: `${restaurantName} waiter` },
  ] as const;
  for (const entry of roles) {
    const created = createRestaurantStaff({
      slug,
      email: entry.email,
      name: entry.name.slice(0, 60),
      role: entry.role,
    });
    if (!created.ok || !created.password) {
      removeRestaurantAccountsForSlug(slug);
      removeRestaurantPlace(slug);
      return { ok: false as const, error: created.ok ? "Could not create staff logins." : created.error };
    }
    staff.push({ email: created.staff.email, role: entry.role, password: created.password });
  }

  setOwnerSettings(slug, { name: restaurantName, upiId, gstPercent: 5, open: true });
  return {
    ok: true as const,
    restaurant: { slug, name: restaurantName },
    owner: { email: owner.email, slug, name: ownerName },
    staff,
  };
}
