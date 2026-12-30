import { randomBytes } from "crypto";
import type { StaffCredentialRecord, StaffRole, StaffUser } from "@/lib/staff-credentials";

function randomPassword() {
  return randomBytes(18).toString("base64url");
}

function venueOf(value: unknown) {
  return value === "hotel" ? "hotel" : "restaurant";
}

export function defaultDevAccounts(env: {
  kitchen?: string;
  reception?: string;
  waiter?: string;
  owner?: string;
  hotelOwner?: string;
  hotelReception?: string;
  hotelKitchen?: string;
}): Array<StaffUser & { password: string }> {
  return [
    {
      email: "kitchen@annapurna.demo",
      role: "kitchen",
      slug: "annapurna",
      name: "QorMenu Restaurant kitchen",
      venue: "restaurant",
      password: env.kitchen || randomPassword(),
    },
    {
      email: "reception@annapurna.demo",
      role: "reception",
      slug: "annapurna",
      name: "QorMenu Restaurant reception",
      venue: "restaurant",
      password: env.reception || randomPassword(),
    },
    {
      email: "waiter@annapurna.demo",
      role: "waiter",
      slug: "annapurna",
      name: "QorMenu Restaurant waiter",
      venue: "restaurant",
      password: env.waiter || randomPassword(),
    },
    {
      email: "owner@annapurna.demo",
      role: "owner",
      slug: "annapurna",
      name: "QorMenu Restaurant owner",
      venue: "restaurant",
      password: env.owner || randomPassword(),
    },
    {
      email: "azaadbharathotels@gmail.com",
      role: "owner",
      slug: "himalayan-roost",
      name: "The Himalayan Roost owner",
      venue: "hotel",
      password: env.hotelOwner || randomPassword(),
    },
    {
      email: "reception@himalayan-roost.demo",
      role: "reception",
      slug: "himalayan-roost",
      name: "The Himalayan Roost front desk",
      venue: "hotel",
      password: env.hotelReception || randomPassword(),
    },
    {
      email: "kitchen@himalayan-roost.demo",
      role: "kitchen",
      slug: "himalayan-roost",
      name: "The Himalayan Roost room service",
      venue: "hotel",
      password: env.hotelKitchen || randomPassword(),
    },
  ];
}

export function migrateCredentialAccounts(
  accounts: Array<Partial<StaffUser> & { password: string; disabled?: boolean }>,
  env?: {
    waiter?: string;
    hotelOwner?: string;
    hotelReception?: string;
    hotelKitchen?: string;
  },
): StaffCredentialRecord[] {
  const normalized: StaffCredentialRecord[] = accounts.map((entry) => ({
    email: String(entry.email || "").toLowerCase(),
    role: entry.role as StaffRole,
    slug: String(entry.slug || ""),
    name: String(entry.name || entry.role || "Staff"),
    venue: venueOf(entry.venue),
    password: entry.password,
    disabled: entry.disabled === true,
  }));
  const hasWaiter = normalized.some(
    (entry) => entry.venue === "restaurant" && entry.role === "waiter" && entry.slug === "annapurna",
  );
  if (!hasWaiter) {
    normalized.push({
      email: "waiter@annapurna.demo",
      role: "waiter",
      slug: "annapurna",
      name: "QorMenu Restaurant waiter",
      venue: "restaurant",
      password: env?.waiter || randomPassword(),
    });
  }
  const hasHotelOwner = normalized.some(
    (entry) => entry.venue === "hotel" && entry.role === "owner" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelOwner) {
    normalized.push({
      email: "azaadbharathotels@gmail.com",
      role: "owner",
      slug: "himalayan-roost",
      name: "The Himalayan Roost owner",
      venue: "hotel",
      password: env?.hotelOwner || randomPassword(),
    });
  }
  const hasHotelReception = normalized.some(
    (entry) => entry.venue === "hotel" && entry.role === "reception" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelReception) {
    normalized.push({
      email: "reception@himalayan-roost.demo",
      role: "reception",
      slug: "himalayan-roost",
      name: "The Himalayan Roost front desk",
      venue: "hotel",
      password: env?.hotelReception || randomPassword(),
    });
  }
  const hasHotelKitchen = normalized.some(
    (entry) => entry.venue === "hotel" && entry.role === "kitchen" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelKitchen) {
    normalized.push({
      email: "kitchen@himalayan-roost.demo",
      role: "kitchen",
      slug: "himalayan-roost",
      name: "The Himalayan Roost room service",
      venue: "hotel",
      password: env?.hotelKitchen || randomPassword(),
    });
  }
  return normalized;
}
