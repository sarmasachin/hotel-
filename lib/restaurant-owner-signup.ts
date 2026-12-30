import { getDemoHotelMeta } from "@/lib/hotel-store";
import { setOwnerSettings, isValidUpiId } from "@/lib/owner-settings";
import { getDemoRestaurantName } from "@/lib/demo-menu";
import {
  createRestaurantOwnerAccount,
  createRestaurantStaff,
  removeRestaurantAccountsForSlug,
} from "@/lib/restaurant-staff";
import { removeRestaurantPlace, saveRestaurantPlace } from "@/lib/restaurant-places";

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

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function signupRestaurantOwner(input: {
  ownerName?: string;
  email?: string;
  password?: string;
  restaurantName?: string;
  slug?: string;
  upiId?: string;
}) {
  const ownerName = (input.ownerName || "").trim();
  const email = (input.email || "").trim().toLowerCase();
  const password = (input.password || "").trim();
  const restaurantName = (input.restaurantName || "").trim().replace(/\s+/g, " ");
  const slug = slugify(input.slug || restaurantName);
  const upiRaw = (input.upiId || "").trim().toLowerCase();
  const upiId = upiRaw || `${slug}.demo@upi`;

  if (ownerName.length < 2 || ownerName.length > 60) {
    return { ok: false as const, error: "Enter an owner name (2–60 chars)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { ok: false as const, error: "Enter a valid owner email." };
  }
  if (password.length < 8 || password.length > 200) {
    return { ok: false as const, error: "Password must be 8–200 characters." };
  }
  if (restaurantName.length < 2 || restaurantName.length > 60) {
    return { ok: false as const, error: "Enter a restaurant name (2–60 chars)." };
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3) {
    return { ok: false as const, error: "Restaurant link must be 3–40 letters, numbers, or hyphens." };
  }
  if (RESERVED.has(slug) || getDemoRestaurantName(slug) || getDemoHotelMeta(slug)) {
    return { ok: false as const, error: "That restaurant link is already used." };
  }
  if (!isValidUpiId(upiId)) {
    return { ok: false as const, error: "Enter a valid UPI ID." };
  }

  saveRestaurantPlace({ slug, name: restaurantName, upiId });
  const owner = createRestaurantOwnerAccount({ slug, email, name: ownerName, password });
  if (!owner.ok) {
    removeRestaurantPlace(slug);
    return owner;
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
