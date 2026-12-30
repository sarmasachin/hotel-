import { cookies } from "next/headers";
import { decodeGuestMode, guestModeCookie, hasGuestMode, type GuestMode } from "@/lib/guest-mode";
import { readGuestMode } from "@/lib/guest-query";

export async function readGuestModeOrSaved(
  slug: string,
  query: {
    table?: string | string[];
    takeaway?: string | string[];
    delivery?: string | string[];
  },
): Promise<GuestMode> {
  const mode = readGuestMode(query);
  if (hasGuestMode(mode)) return mode;
  const raw = (await cookies()).get(guestModeCookie(slug))?.value;
  let saved = decodeGuestMode(raw);
  if (!saved && raw) {
    try {
      saved = decodeGuestMode(decodeURIComponent(raw));
    } catch {
      saved = null;
    }
  }
  return saved ?? mode;
}
