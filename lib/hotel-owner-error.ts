const DEFAULT_FALLBACK = "Something went wrong. Please try again.";

export type ApiPayload = { ok?: boolean; error?: string };

const EXACT_MAP: Record<string, string> = {
  "sign in required.": "Your session has expired. Please sign in again.",
  "hotel owner access required.": "You don't have permission to access the hotel dashboard.",
  "wrong hotel.": "This property is not available in your account. Please select your hotel again.",
  "invalid csrf token.": "For your security, this page needs a quick refresh. Please refresh and try again.",
  "forbidden origin.": "For your security, this page needs a quick refresh. Please refresh and try again.",
  "bad request.": "Something looked incomplete. Please check your details and try again.",
  "nothing to update.": "No changes to save yet. Please update a field first.",
  "booking required.": "Please select a booking and try again.",
  "room required.": "Please select a room and try again.",
  "room token required.": "Please select a room and try again.",
  "menu item required.": "Please select a menu item and try again.",
  "room not found.": "This room couldn't be found. Please refresh the page.",
  "hotel not found.": "This hotel couldn't be found. Please refresh and try again.",
  "menu item not found.": "This menu item was already removed. Please refresh the menu.",
  "booking not found.": "This booking couldn't be found. Please refresh the list.",
  "network error. try again.": "No internet connection. Please check your connection and try again.",
  "enter valid hotel profile values and times as hh:mm.":
    "Please enter valid hotel details and valid check-in / check-out times.",
  "enter room rates from ₹500 to ₹200000, gst 0 to 28, and a 15-character gstin or blank.":
    "Room rates must be between ₹500 and ₹2,00,000, GST between 0% and 28%, and GSTIN must be 15 characters (or leave blank).",
  "enter a valid name, category, price, and persons (1 / 2 / 3 / group).":
    "Please enter a valid dish name, category, price, and serving size.",
  "could not update menu item. check values.":
    "Couldn't update this menu item. Please check the details and try again.",
  "enter guest name, 10-digit mobile, otp email, and age.":
    "Please enter a valid guest name, 10-digit mobile number, email, and age.",
  "new password and confirmation do not match.":
    "New password and confirm password don't match.",
  "choose a photo.": "Please choose a photo to upload.",
};

const TECHNICAL_PATTERNS = [
  /csrf/i,
  /unknown .* action/i,
  /\bbad request\b/i,
  /unexpected token/i,
  /\bjson\b/i,
  /syntaxerror|typeerror|referenceerror/i,
  /econn|enotfound|etimedout|socket/i,
  /stack trace|at\s+\w+\s*\(/i,
  /failed to fetch/i,
  /networkerror/i,
  /load failed/i,
];

function isTechnical(message: string) {
  if (message.length > 180) return true;
  if (/[{}<>]/.test(message)) return true;
  return TECHNICAL_PATTERNS.some((pattern) => pattern.test(message));
}

function statusMessage(status: number, fallback: string) {
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You don't have permission to do that. Please refresh and try again.";
  if (status === 404) return "We couldn't find what you were looking for. Please refresh the page.";
  if (status === 408) return "This is taking longer than expected. Please try again.";
  if (status === 429) return "Too many attempts right now. Please wait a minute and try again.";
  if (status >= 500) return "Something went wrong on our side. Please try again in a moment.";
  return fallback;
}

export function friendlyHotelOwnerError(
  raw: unknown,
  status?: number,
  fallback = DEFAULT_FALLBACK,
): string {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (text) {
    const mapped = EXACT_MAP[text.toLowerCase()];
    if (mapped) return mapped;
    if (/^unknown .* action\.?$/i.test(text)) {
      return "We couldn't complete this action. Please refresh the page and try again.";
    }
    if (text.includes("OTP email")) {
      return text.replace(/OTP email/g, "email");
    }
    if (!isTechnical(text)) {
      return text;
    }
  }
  if (typeof status === "number" && status >= 400) {
    return statusMessage(status, fallback);
  }
  return fallback;
}

export function friendlyFetchError(
  err?: unknown,
  fallback = "No internet connection. Please check your connection and try again.",
): string {
  if (err && typeof err === "object" && "name" in err && (err as { name?: string }).name === "AbortError") {
    return "This is taking longer than expected. Please try again.";
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "No internet connection. Please check your connection and try again.";
  }
  if (err instanceof Error && !isTechnical(err.message) && err.message.trim()) {
    return err.message.trim();
  }
  return fallback;
}

export async function safeReadJson<T extends object>(
  response: Response,
): Promise<(T & ApiPayload) | null> {
  try {
    const data = (await response.json()) as unknown;
    return data && typeof data === "object" ? (data as T & ApiPayload) : null;
  } catch {
    return null;
  }
}

export function responseError<T extends object>(
  response: Response,
  data: (T & ApiPayload) | null,
  fallback = DEFAULT_FALLBACK,
): string {
  return friendlyHotelOwnerError(data?.error, response.status, fallback);
}
