import {
  destroyStaffSessionsForEmail,
  generateStaffPassword,
  sealStaffPassword,
  readStaffCredentialsFile,
  staffHomeSlugForEmail,
  verifyStaffLogin,
  writeStaffCredentialsFile,
  type StaffCredentialRecord,
  type StaffRole,
} from "@/lib/staff-auth";
import { newPasswordError } from "@/lib/auth-validate";
import { loadExtraHotelMap } from "@/lib/hotel-properties";
import { getDemoHotelMeta } from "@/lib/hotel-store";

export type HotelStaffRole = Extract<StaffRole, "reception" | "kitchen" | "housekeeping">;

export type HotelStaffPublic = {
  email: string;
  name: string;
  role: StaffRole;
  slug: string;
  venue: "hotel";
  disabled: boolean;
  isOwner: boolean;
};

function isHotelStaffRole(value: string): value is HotelStaffRole {
  return value === "reception" || value === "kitchen" || value === "housekeeping";
}

export function listHotelStaff(slug: string): HotelStaffPublic[] | null {
  const file = readStaffCredentialsFile();
  if (!file) return null;
  return file.accounts
    .filter((entry) => entry.venue === "hotel" && entry.slug === slug)
    .map((entry) => ({
      email: entry.email,
      name: entry.name,
      role: entry.role,
      slug: entry.slug,
      venue: "hotel" as const,
      disabled: entry.disabled === true,
      isOwner: entry.role === "owner",
    }))
    .sort((a, b) => {
      if (a.isOwner !== b.isOwner) return a.isOwner ? -1 : 1;
      return a.email.localeCompare(b.email);
    });
}

export function ensureDefaultHotelStaff() {
  const slugs = new Set(["himalayan-roost", ...Object.keys(loadExtraHotelMap())]);
  for (const slug of slugs) {
    const meta = getDemoHotelMeta(slug);
    if (meta) seedDefaultHotelStaff(slug, meta.name);
  }
}

export function seedDefaultHotelStaff(slugRaw: string, hotelName: string) {
  const slug = slugRaw.trim().toLowerCase();
  const label = hotelName.trim() || slug;
  const roles: Array<{ role: HotelStaffRole; email: string; name: string }> = [
    { role: "reception", email: `reception@${slug}.demo`, name: `${label} front desk` },
    { role: "kitchen", email: `kitchen@${slug}.demo`, name: `${label} room service` },
    { role: "housekeeping", email: `housekeeping@${slug}.demo`, name: `${label} housekeeping` },
  ];
  const created: Array<{ email: string; role: HotelStaffRole }> = [];
  for (const entry of roles) {
    const result = createHotelStaff({
      slug,
      email: entry.email,
      name: entry.name.slice(0, 60),
      role: entry.role,
    });
    if (result.ok) {
      created.push({ email: result.staff.email, role: entry.role });
    }
  }
  return created;
}

export function removeHotelStaffForSlug(slugRaw: string) {
  const file = readStaffCredentialsFile();
  if (!file) return;
  const slug = slugRaw.trim().toLowerCase();
  const removed = file.accounts.filter(
    (entry) => entry.venue === "hotel" && entry.slug === slug && entry.role !== "owner",
  );
  file.accounts = file.accounts.filter(
    (entry) => !(entry.venue === "hotel" && entry.slug === slug && entry.role !== "owner"),
  );
  writeStaffCredentialsFile(file);
  for (const entry of removed) destroyStaffSessionsForEmail(entry.email);
}

export function createHotelStaff(input: {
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
  const roleRaw = (input.role || "").trim();
  if (!slug) return { ok: false as const, error: "Hotel required." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { ok: false as const, error: "Enter a valid staff email." };
  }
  if (name.length < 2 || name.length > 60) {
    return { ok: false as const, error: "Enter a staff name (2–60 chars)." };
  }
  if (!isHotelStaffRole(roleRaw)) {
    return { ok: false as const, error: "Role must be Front desk, Room service, or Housekeeping." };
  }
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
    role: roleRaw,
    slug,
    venue: "hotel",
    salt: secret.salt,
    hash: secret.hash,
    disabled: false,
  };
  file.accounts.push(record);
  writeStaffCredentialsFile(file);

  return {
    ok: true as const,
    staff: {
      email,
      name,
      role: roleRaw,
      slug,
      venue: "hotel" as const,
      disabled: false,
      isOwner: false,
    },
    password,
  };
}

export function setHotelStaffDisabled(input: {
  slug: string;
  email?: string;
  disabled?: boolean;
  actorEmail?: string;
}) {
  const file = readStaffCredentialsFile();
  if (!file) return { ok: false as const, error: "Staff store unavailable." };
  const slug = input.slug.trim().toLowerCase();
  const email = (input.email || "").trim().toLowerCase();
  if (typeof input.disabled !== "boolean") {
    return { ok: false as const, error: "Disabled flag required." };
  }
  const index = file.accounts.findIndex(
    (entry) => entry.email === email && entry.venue === "hotel" && entry.slug === slug,
  );
  if (index < 0) return { ok: false as const, error: "Staff not found." };
  const current = file.accounts[index];
  if (current.role === "owner") {
    return { ok: false as const, error: "Owner account cannot be disabled here." };
  }
  if (input.actorEmail && email === input.actorEmail.trim().toLowerCase()) {
    return { ok: false as const, error: "You cannot disable your own login." };
  }
  file.accounts[index] = { ...current, disabled: input.disabled };
  writeStaffCredentialsFile(file);
  if (input.disabled) destroyStaffSessionsForEmail(email);
  return {
    ok: true as const,
    staff: {
      email: current.email,
      name: current.name,
      role: current.role,
      slug: current.slug,
      venue: "hotel" as const,
      disabled: input.disabled,
      isOwner: false,
    },
  };
}

export async function changeHotelOwnerPassword(input: {
  slug: string;
  email: string;
  currentPassword?: string;
  newPassword?: string;
}) {
  const file = readStaffCredentialsFile();
  if (!file) return { ok: false as const, error: "Staff store unavailable." };
  const email = input.email.trim().toLowerCase();
  const homeSlug = staffHomeSlugForEmail(email) || input.slug.trim().toLowerCase();
  const index = file.accounts.findIndex(
    (entry) =>
      entry.email === email && entry.venue === "hotel" && entry.slug === homeSlug && entry.role === "owner",
  );
  if (index < 0) return { ok: false as const, error: "Owner account not found." };
  const currentPassword = input.currentPassword || "";
  const newPassword = (input.newPassword || "").trim();
  const passwordError = newPasswordError(newPassword);
  if (passwordError) return { ok: false as const, error: passwordError };
  if (newPassword === currentPassword) {
    return { ok: false as const, error: "Choose a new password." };
  }
  const verified = await verifyStaffLogin(email, currentPassword);
  if (!verified || verified.role !== "owner" || verified.slug !== homeSlug) {
    return { ok: false as const, error: "Current password is wrong." };
  }
  file.accounts[index] = { ...file.accounts[index], ...sealStaffPassword(newPassword) };
  writeStaffCredentialsFile(file);
  destroyStaffSessionsForEmail(email);
  return { ok: true as const };
}

export function resetHotelStaffPassword(input: {
  slug: string;
  email?: string;
  password?: string;
}) {
  const file = readStaffCredentialsFile();
  if (!file) return { ok: false as const, error: "Staff store unavailable." };
  const slug = input.slug.trim().toLowerCase();
  const email = (input.email || "").trim().toLowerCase();
  const index = file.accounts.findIndex(
    (entry) => entry.email === email && entry.venue === "hotel" && entry.slug === slug,
  );
  if (index < 0) return { ok: false as const, error: "Staff not found." };
  const current = file.accounts[index];
  if (current.role === "owner") {
    return { ok: false as const, error: "Reset owner password from secure ops, not this panel." };
  }

  let password = (input.password || "").trim();
  if (!password) password = generateStaffPassword();
  const passwordError = newPasswordError(password);
  if (passwordError) return { ok: false as const, error: passwordError };

  file.accounts[index] = { ...current, ...sealStaffPassword(password) };
  writeStaffCredentialsFile(file);
  destroyStaffSessionsForEmail(email);
  return {
    ok: true as const,
    email,
    password,
  };
}

export function createHotelOwnerAccount(input: {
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
  if (!slug) return { ok: false as const, error: "Hotel required." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { ok: false as const, error: "Enter a valid owner email." };
  }
  if (name.length < 2 || name.length > 60) {
    return { ok: false as const, error: "Enter an owner name (2–60 chars)." };
  }
  if (!sealed) {
    const passwordError = newPasswordError(password);
    if (passwordError) return { ok: false as const, error: passwordError };
  }
  if (file.accounts.some((entry) => entry.email === email)) {
    return { ok: false as const, error: "That email already exists." };
  }
  if (file.accounts.some((entry) => entry.venue === "hotel" && entry.role === "owner" && entry.slug === slug)) {
    return { ok: false as const, error: "That hotel already has an owner." };
  }
  file.accounts.push({
    email,
    name,
    role: "owner",
    slug,
    venue: "hotel",
    ...(sealed || sealStaffPassword(password)),
    disabled: false,
  });
  writeStaffCredentialsFile(file);
  return { ok: true as const, email, slug };
}

export function removeHotelOwnerForSlug(slugRaw: string) {
  const file = readStaffCredentialsFile();
  if (!file) return;
  const slug = slugRaw.trim().toLowerCase();
  const removed = file.accounts.filter(
    (entry) => entry.venue === "hotel" && entry.slug === slug && entry.role === "owner",
  );
  if (removed.length === 0) return;
  file.accounts = file.accounts.filter(
    (entry) => !(entry.venue === "hotel" && entry.slug === slug && entry.role === "owner"),
  );
  writeStaffCredentialsFile(file);
  for (const entry of removed) destroyStaffSessionsForEmail(entry.email);
}
