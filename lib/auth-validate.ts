import { isDisposableEmail } from "@/lib/disposable-email";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEMP_EMAIL_ERROR = "Use a permanent email address. Temporary email is not allowed.";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UPI = /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,64}$/i;
const PHONE = /^\+?[0-9][0-9\s-]{5,38}$/;
const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password12",
  "password123",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "qwertyui",
  "letmein1",
  "welcome1",
  "admin123",
  "iloveyou",
]);

export function newPasswordError(password: string) {
  if (password.length < 10 || password.length > 200) return "Password must be 10–200 characters.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include a letter and a number.";
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) return "Choose a less common password.";
  return "";
}

export type LoginFields = { email?: string; password?: string };
export type ForgotEmailFields = { email?: string };
export type PasswordResetFields = {
  email?: string;
  code?: string;
  password?: string;
  confirmPassword?: string;
};
export type RestaurantSignupFields = {
  ownerName?: string;
  email?: string;
  password?: string;
  restaurantName?: string;
  slug?: string;
  upiId?: string;
};
export type HotelSignupFields = {
  ownerName?: string;
  email?: string;
  password?: string;
  hotelName?: string;
  slug?: string;
  reception?: string;
  phone?: string;
  address?: string;
};

export function slugifyAuthLink(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function firstError(fields: Record<string, string | undefined>) {
  return Object.values(fields).find(Boolean) || "Check the highlighted fields.";
}

export function validateLogin(emailRaw: string, passwordRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const password = passwordRaw;
  const fields: LoginFields = {};
  if (!email) fields.email = "Enter your email or ID.";
  else if (!EMAIL.test(email) || email.length > 120) fields.email = "Enter a valid email or ID.";
  if (!password) fields.password = "Enter your password.";
  else if (password.length < 8 || password.length > 200) fields.password = "Password must be 8–200 characters.";
  if (fields.email || fields.password) {
    return { ok: false as const, error: firstError(fields), fields };
  }
  return { ok: true as const, email, password };
}

export function validateForgotEmail(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const fields: ForgotEmailFields = {};
  if (!email) fields.email = "Enter your email or ID.";
  else if (!EMAIL.test(email) || email.length > 120) fields.email = "Enter a valid email or ID.";
  if (fields.email) {
    return { ok: false as const, error: firstError(fields), fields };
  }
  return { ok: true as const, email };
}

export function validatePasswordReset(input: {
  email?: string;
  code?: string;
  password?: string;
  confirmPassword?: string;
}) {
  const email = (input.email || "").trim().toLowerCase();
  const code = (input.code || "").trim();
  const password = (input.password || "").trim();
  const confirmPassword = (input.confirmPassword || "").trim();
  const fields: PasswordResetFields = {};
  if (!email) fields.email = "Enter your email or ID.";
  else if (!EMAIL.test(email) || email.length > 120) fields.email = "Enter a valid email or ID.";
  if (!/^\d{6}$/.test(code)) fields.code = "Enter the 6-digit OTP.";
  const passwordError = newPasswordError(password);
  if (passwordError) fields.password = passwordError;
  if (!confirmPassword) fields.confirmPassword = "Confirm the new password.";
  else if (password && confirmPassword !== password) fields.confirmPassword = "New password and confirmation do not match.";
  if (fields.email || fields.code || fields.password || fields.confirmPassword) {
    return { ok: false as const, error: firstError(fields), fields };
  }
  return { ok: true as const, email, code, password };
}

export function validateRestaurantSignup(input: {
  ownerName?: string;
  email?: string;
  password?: string;
  restaurantName?: string;
  slug?: string;
  upiId?: string;
}) {
  const ownerName = (input.ownerName || "").trim().replace(/\s+/g, " ");
  const email = (input.email || "").trim().toLowerCase();
  const password = (input.password || "").trim();
  const restaurantName = (input.restaurantName || "").trim().replace(/\s+/g, " ");
  const slugRaw = (input.slug || "").trim();
  const slug = slugifyAuthLink(slugRaw || restaurantName);
  const upiId = (input.upiId || "").trim().toLowerCase();
  const fields: RestaurantSignupFields = {};

  if (ownerName.length < 2 || ownerName.length > 60) fields.ownerName = "Enter an owner name (2–60 chars).";
  if (!EMAIL.test(email) || email.length > 120) fields.email = "Enter a valid owner email.";
  else if (isDisposableEmail(email)) fields.email = TEMP_EMAIL_ERROR;
  const restaurantPasswordError = newPasswordError(password);
  if (restaurantPasswordError) fields.password = restaurantPasswordError;
  if (restaurantName.length < 2 || restaurantName.length > 60) {
    fields.restaurantName = "Enter a restaurant name (2–60 chars).";
  }
  if (slugRaw && (!SLUG.test(slug) || slug.length < 3)) {
    fields.slug = "Restaurant link must be 3–40 letters, numbers, or hyphens.";
  } else if (!slugRaw && restaurantName.length >= 2 && (!SLUG.test(slug) || slug.length < 3)) {
    fields.restaurantName = "Restaurant link must be 3–40 letters, numbers, or hyphens.";
  }
  if (upiId && !UPI.test(upiId)) fields.upiId = "Enter a valid UPI ID.";

  if (Object.keys(fields).length) {
    return { ok: false as const, error: firstError(fields), fields };
  }
  return {
    ok: true as const,
    data: { ownerName, email, password, restaurantName, slug, upiId },
  };
}

export function validateHotelSignup(input: {
  ownerName?: string;
  email?: string;
  password?: string;
  hotelName?: string;
  slug?: string;
  reception?: string;
  phone?: string;
  address?: string;
}) {
  const ownerName = (input.ownerName || "").trim().replace(/\s+/g, " ");
  const email = (input.email || "").trim().toLowerCase();
  const password = (input.password || "").trim();
  const hotelName = (input.hotelName || "").trim().replace(/\s+/g, " ");
  const slugRaw = (input.slug || "").trim();
  const slug = slugifyAuthLink(slugRaw || hotelName);
  const reception = (input.reception || "").trim().replace(/\s+/g, " ") || "Reception";
  const phone = (input.phone || "").trim();
  const address = (input.address || "").trim().replace(/\s+/g, " ");
  const fields: HotelSignupFields = {};

  if (ownerName.length < 2 || ownerName.length > 60) fields.ownerName = "Enter an owner name (2–60 chars).";
  if (!EMAIL.test(email) || email.length > 120) fields.email = "Enter a valid owner email.";
  else if (isDisposableEmail(email)) fields.email = TEMP_EMAIL_ERROR;
  const hotelPasswordError = newPasswordError(password);
  if (hotelPasswordError) fields.password = hotelPasswordError;
  if (hotelName.length < 2 || hotelName.length > 80) fields.hotelName = "Enter a hotel name (2–80 chars).";
  if (slugRaw && (!SLUG.test(slug) || slug.length < 3)) {
    fields.slug = "Hotel link must be 3–40 letters, numbers, or hyphens.";
  } else if (!slugRaw && hotelName.length >= 2 && (!SLUG.test(slug) || slug.length < 3)) {
    fields.hotelName = "Hotel link must be 3–40 letters, numbers, or hyphens.";
  }
  if (reception.length < 2 || reception.length > 120) fields.reception = "Enter a reception line (2–120 chars).";
  if (phone && (!PHONE.test(phone) || phone.replace(/\D/g, "").length < 7)) {
    fields.phone = "Enter a valid phone number.";
  } else if (phone.length > 40) fields.phone = "Phone is too long.";
  if (address.length > 160) fields.address = "Address is too long.";

  if (Object.keys(fields).length) {
    return { ok: false as const, error: firstError(fields), fields };
  }
  return {
    ok: true as const,
    data: { ownerName, email, password, hotelName, slug, reception, phone, address },
  };
}

export function signupFieldsForError(error: string) {
  const text = error.toLowerCase();
  if (text.includes("email")) return { email: error };
  if (text.includes("restaurant link") || text.includes("hotel link")) return { slug: error };
  if (text.includes("upi")) return { upiId: error };
  if (text.includes("hotel name")) return { hotelName: error };
  if (text.includes("reception")) return { reception: error };
  if (text.includes("phone")) return { phone: error };
  if (text.includes("address")) return { address: error };
  return undefined;
}
