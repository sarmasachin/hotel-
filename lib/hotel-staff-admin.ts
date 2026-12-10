import {
  destroyStaffSessionsForEmail,
  generateStaffPassword,
  readStaffCredentialsFile,
  writeStaffCredentialsFile,
  type StaffCredentialRecord,
  type StaffRole,
} from "@/lib/staff-auth";

export type HotelStaffRole = Extract<StaffRole, "reception" | "kitchen">;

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
  return value === "reception" || value === "kitchen";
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
    return { ok: false as const, error: "Role must be Front desk or Room service." };
  }
  if (file.accounts.some((entry) => entry.email === email)) {
    return { ok: false as const, error: "That email already exists." };
  }

  let password = (input.password || "").trim();
  if (!password) password = generateStaffPassword();
  if (password.length < 8 || password.length > 200) {
    return { ok: false as const, error: "Password must be 8–200 characters." };
  }

  const record: StaffCredentialRecord = {
    email,
    name,
    role: roleRaw,
    slug,
    venue: "hotel",
    password,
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
  if (password.length < 8 || password.length > 200) {
    return { ok: false as const, error: "Password must be 8–200 characters." };
  }

  file.accounts[index] = { ...current, password };
  writeStaffCredentialsFile(file);
  destroyStaffSessionsForEmail(email);
  return {
    ok: true as const,
    email,
    password,
  };
}
