import {
  destroyStaffSessionsForEmail,
  readStaffCredentialsFile,
  sealStaffPassword,
  staffHomeSlugForEmail,
  verifyStaffLogin,
  writeStaffCredentialsFile,
} from "@/lib/staff-auth";
import { newPasswordError } from "@/lib/auth-validate";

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
