import {
  destroyStaffSessionsForEmail,
  generateStaffPassword,
  sealStaffPassword,
  readStaffCredentialsFile,
  writeStaffCredentialsFile,
  type StaffCredentialRecord,
  type StaffRole,
} from "@/lib/staff-auth";
import { newPasswordError } from "@/lib/auth-validate";

export type RestaurantStaffRole = Extract<StaffRole, "reception" | "kitchen" | "waiter">;

export type RestaurantStaffPublic = {
  email: string;
  name: string;
  role: StaffRole;
  disabled: boolean;
  isOwner: boolean;
};

function isRestaurantRole(value: string): value is RestaurantStaffRole {
  return value === "reception" || value === "kitchen" || value === "waiter";
}

export function listRestaurantStaff(slug: string): RestaurantStaffPublic[] | null {
  const file = readStaffCredentialsFile();
  if (!file) return null;
  return file.accounts
    .filter((entry) => (entry.venue || "restaurant") === "restaurant" && entry.slug === slug)
    .map((entry) => ({
      email: entry.email,
      name: entry.name,
      role: entry.role,
      disabled: entry.disabled === true,
      isOwner: entry.role === "owner",
    }))
    .sort((a, b) => Number(b.isOwner) - Number(a.isOwner) || a.email.localeCompare(b.email));
}

export function createRestaurantStaff(input: {
  slug: string;
  email?: string;
  name?: string;
  role?: string;
  password?: string;
}) {
  const file = readStaffCredentialsFile();
  if (!file) return { ok: false as const, error: "Staff store unavailable." };
  const slug = input.slug.trim().toLowerCase();
  const email = (input.email || "").trim().toLowerCase();
  const name = (input.name || "").trim();
  const role = (input.role || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { ok: false as const, error: "Enter a valid staff email." };
  }
  if (name.length < 2 || name.length > 60) return { ok: false as const, error: "Enter a staff name (2–60 chars)." };
  if (!isRestaurantRole(role)) return { ok: false as const, error: "Role must be Kitchen, Cashier, or Waiter." };
  if (file.accounts.some((entry) => entry.email === email)) {
    return { ok: false as const, error: "That email already exists." };
  }
  let password = (input.password || "").trim();
  if (!password) password = generateStaffPassword();
  const passwordError = newPasswordError(password);
  if (passwordError) return { ok: false as const, error: passwordError };
  const secret = sealStaffPassword(password);
  const record: StaffCredentialRecord = {
    email,
    name,
    role,
    slug,
    venue: "restaurant",
    salt: secret.salt,
    hash: secret.hash,
    disabled: false,
  };
  file.accounts.push(record);
  writeStaffCredentialsFile(file);
  return { ok: true as const, staff: { email, name, role, disabled: false, isOwner: false }, password };
}

export function createRestaurantOwnerAccount(input: {
  slug: string;
  email?: string;
  name?: string;
  password?: string;
  salt?: string;
  hash?: string;
}) {
  const file = readStaffCredentialsFile();
  if (!file) return { ok: false as const, error: "Staff store unavailable." };
  const slug = input.slug.trim().toLowerCase();
  const email = (input.email || "").trim().toLowerCase();
  const name = (input.name || "").trim();
  const password = (input.password || "").trim();
  const sealed = input.salt && input.hash ? { salt: input.salt, hash: input.hash } : null;
  if (!slug) return { ok: false as const, error: "Restaurant required." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { ok: false as const, error: "Enter a valid owner email." };
  }
  if (name.length < 2 || name.length > 60) return { ok: false as const, error: "Enter an owner name (2–60 chars)." };
  if (!sealed) {
    const passwordError = newPasswordError(password);
    if (passwordError) return { ok: false as const, error: passwordError };
  }
  if (file.accounts.some((entry) => entry.email === email)) {
    return { ok: false as const, error: "That email already exists." };
  }
  if (file.accounts.some((entry) => (entry.venue || "restaurant") === "restaurant" && entry.role === "owner" && entry.slug === slug)) {
    return { ok: false as const, error: "That restaurant already has an owner." };
  }
  file.accounts.push({
    email,
    name,
    role: "owner",
    slug,
    venue: "restaurant",
    ...(sealed || sealStaffPassword(password)),
    disabled: false,
  });
  writeStaffCredentialsFile(file);
  return { ok: true as const, email, slug };
}

export function removeRestaurantAccountsForSlug(slugRaw: string) {
  const file = readStaffCredentialsFile();
  if (!file) return;
  const slug = slugRaw.trim().toLowerCase();
  if (!slug || slug === "annapurna") return;
  const removed = file.accounts.filter(
    (entry) => (entry.venue || "restaurant") === "restaurant" && entry.slug === slug,
  );
  if (removed.length === 0) return;
  file.accounts = file.accounts.filter(
    (entry) => !((entry.venue || "restaurant") === "restaurant" && entry.slug === slug),
  );
  writeStaffCredentialsFile(file);
  for (const entry of removed) destroyStaffSessionsForEmail(entry.email);
}

export function setRestaurantStaffDisabled(slug: string, emailRaw: string, disabled: boolean) {
  const file = readStaffCredentialsFile();
  if (!file) return { ok: false as const, error: "Staff store unavailable." };
  const email = emailRaw.trim().toLowerCase();
  const index = file.accounts.findIndex(
    (entry) => entry.email === email && (entry.venue || "restaurant") === "restaurant" && entry.slug === slug,
  );
  if (index < 0) return { ok: false as const, error: "Staff not found." };
  if (file.accounts[index].role === "owner") return { ok: false as const, error: "Owner account cannot be disabled." };
  file.accounts[index] = { ...file.accounts[index], disabled };
  writeStaffCredentialsFile(file);
  if (disabled) destroyStaffSessionsForEmail(email);
  return { ok: true as const };
}
