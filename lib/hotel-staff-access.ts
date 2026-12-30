import { listOwnedHotelSlugs } from "@/lib/hotel-properties";
import { staffHomeSlugForEmail } from "@/lib/staff-credentials";
import type { StaffSession } from "@/lib/staff-credentials";

/** Hotels this hotel login may open. Staff stay on their own hotel; owners can switch. */
export function hotelSlugsForSession(session: StaffSession) {
  if (session.venue !== "hotel") return [session.slug];
  if (session.role === "owner") {
    const home = staffHomeSlugForEmail(session.email) || session.slug;
    return listOwnedHotelSlugs(session.email, home);
  }
  return [session.slug.trim().toLowerCase()];
}

export function staffCanUseHotelSlug(session: StaffSession, slug: string) {
  const target = slug.trim().toLowerCase();
  if (!target) return false;
  return hotelSlugsForSession(session).includes(target);
}
