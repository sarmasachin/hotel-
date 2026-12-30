import { randomBytes } from "crypto";
import type { StaffCredentialRecord, StaffRole, StaffUser } from "@/lib/staff-credentials";
import { hashStaffPassword } from "@/lib/staff-password";

function randomPassword() {
  for (let i = 0; i < 8; i += 1) {
    const password = randomBytes(18).toString("base64url");
    if (/[A-Za-z]/.test(password) && /[0-9]/.test(password) && password.length >= 10) return password;
  }
  return `Staff${randomBytes(12).toString("hex")}9`;
}

function venueOf(value: unknown) {
  return value === "hotel" ? "hotel" : "restaurant";
}

type SeedAccount = Partial<StaffUser> & {
  password?: string;
  salt?: string;
  hash?: string;
  disabled?: boolean;
};

function hashedAccount(entry: {
  email: string;
  role: StaffRole;
  slug: string;
  name: string;
  venue: "restaurant" | "hotel";
  password?: string;
  salt?: string;
  hash?: string;
  disabled?: boolean;
}): StaffCredentialRecord {
  const secret =
    entry.salt && entry.hash && !entry.password
      ? { salt: entry.salt, hash: entry.hash }
      : hashStaffPassword(entry.password || randomPassword());
  return {
    email: entry.email.toLowerCase(),
    role: entry.role,
    slug: entry.slug,
    name: entry.name,
    venue: entry.venue,
    disabled: entry.disabled === true,
    salt: secret.salt,
    hash: secret.hash,
  };
}

export function defaultDevAccounts(env: {
  kitchen?: string;
  reception?: string;
  waiter?: string;
  owner?: string;
  hotelOwner?: string;
  hotelReception?: string;
  hotelKitchen?: string;
}): StaffCredentialRecord[] {
  return [
    hashedAccount({
      email: "kitchen@annapurna.demo",
      role: "kitchen",
      slug: "annapurna",
      name: "QorMenu Restaurant kitchen",
      venue: "restaurant",
      password: env.kitchen || randomPassword(),
    }),
    hashedAccount({
      email: "reception@annapurna.demo",
      role: "reception",
      slug: "annapurna",
      name: "QorMenu Restaurant reception",
      venue: "restaurant",
      password: env.reception || randomPassword(),
    }),
    hashedAccount({
      email: "waiter@annapurna.demo",
      role: "waiter",
      slug: "annapurna",
      name: "QorMenu Restaurant waiter",
      venue: "restaurant",
      password: env.waiter || randomPassword(),
    }),
    hashedAccount({
      email: "owner@annapurna.demo",
      role: "owner",
      slug: "annapurna",
      name: "QorMenu Restaurant owner",
      venue: "restaurant",
      password: env.owner || randomPassword(),
    }),
    hashedAccount({
      email: "azaadbharathotels@gmail.com",
      role: "owner",
      slug: "himalayan-roost",
      name: "The Himalayan Roost owner",
      venue: "hotel",
      password: env.hotelOwner || randomPassword(),
    }),
    hashedAccount({
      email: "reception@himalayan-roost.demo",
      role: "reception",
      slug: "himalayan-roost",
      name: "The Himalayan Roost front desk",
      venue: "hotel",
      password: env.hotelReception || randomPassword(),
    }),
    hashedAccount({
      email: "kitchen@himalayan-roost.demo",
      role: "kitchen",
      slug: "himalayan-roost",
      name: "The Himalayan Roost room service",
      venue: "hotel",
      password: env.hotelKitchen || randomPassword(),
    }),
  ];
}

export function migrateCredentialAccounts(
  accounts: SeedAccount[],
  env?: {
    waiter?: string;
    hotelOwner?: string;
    hotelReception?: string;
    hotelKitchen?: string;
  },
): StaffCredentialRecord[] {
  const normalized = accounts
    .filter((entry) => entry.email && entry.role && entry.slug)
    .map((entry) =>
      hashedAccount({
        email: String(entry.email || "").toLowerCase(),
        role: entry.role as StaffRole,
        slug: String(entry.slug || ""),
        name: String(entry.name || entry.role || "Staff"),
        venue: venueOf(entry.venue),
        password: entry.password,
        salt: entry.salt,
        hash: entry.hash,
        disabled: entry.disabled === true,
      }),
    );
  const hasWaiter = normalized.some(
    (entry) => entry.venue === "restaurant" && entry.role === "waiter" && entry.slug === "annapurna",
  );
  if (!hasWaiter) {
    normalized.push(
      hashedAccount({
        email: "waiter@annapurna.demo",
        role: "waiter",
        slug: "annapurna",
        name: "QorMenu Restaurant waiter",
        venue: "restaurant",
        password: env?.waiter || randomPassword(),
      }),
    );
  }
  const hasHotelOwner = normalized.some(
    (entry) => entry.venue === "hotel" && entry.role === "owner" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelOwner) {
    normalized.push(
      hashedAccount({
        email: "azaadbharathotels@gmail.com",
        role: "owner",
        slug: "himalayan-roost",
        name: "The Himalayan Roost owner",
        venue: "hotel",
        password: env?.hotelOwner || randomPassword(),
      }),
    );
  }
  const hasHotelReception = normalized.some(
    (entry) => entry.venue === "hotel" && entry.role === "reception" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelReception) {
    normalized.push(
      hashedAccount({
        email: "reception@himalayan-roost.demo",
        role: "reception",
        slug: "himalayan-roost",
        name: "The Himalayan Roost front desk",
        venue: "hotel",
        password: env?.hotelReception || randomPassword(),
      }),
    );
  }
  const hasHotelKitchen = normalized.some(
    (entry) => entry.venue === "hotel" && entry.role === "kitchen" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelKitchen) {
    normalized.push(
      hashedAccount({
        email: "kitchen@himalayan-roost.demo",
        role: "kitchen",
        slug: "himalayan-roost",
        name: "The Himalayan Roost room service",
        venue: "hotel",
        password: env?.hotelKitchen || randomPassword(),
      }),
    );
  }
  return normalized;
}
