export function menuHref(slug: string, table: string | null) {
  return table ? `/${slug}?table=${encodeURIComponent(table)}` : `/${slug}`;
}

export function cartHref(slug: string, table: string | null) {
  return table ? `/${slug}/cart?table=${encodeURIComponent(table)}` : `/${slug}/cart`;
}

export function payHref(slug: string, table: string | null) {
  return table ? `/${slug}/pay?table=${encodeURIComponent(table)}` : `/${slug}/pay`;
}

export function successHref(slug: string, table: string | null) {
  return table ? `/${slug}/success?table=${encodeURIComponent(table)}` : `/${slug}/success`;
}

export function trackHref(slug: string, table: string | null) {
  return table ? `/${slug}/track?table=${encodeURIComponent(table)}` : `/${slug}/track`;
}

export function loginHref() {
  return "/login";
}

export function kitchenHref(slug: string) {
  return `/kitchen?slug=${encodeURIComponent(slug)}`;
}

export function receptionHref(slug: string) {
  return `/reception?slug=${encodeURIComponent(slug)}`;
}

export function ownerHref(slug: string) {
  return `/owner?slug=${encodeURIComponent(slug)}`;
}

export function hotelOwnerHref(slug: string) {
  return `/hotel-owner?slug=${encodeURIComponent(slug)}`;
}

export function frontDeskHref(slug: string) {
  return `/front-desk?slug=${encodeURIComponent(slug)}`;
}

export function frontDeskBillHref(slug: string, token: string) {
  return `/front-desk/bill?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(token)}`;
}

export function roomServiceHref(slug: string) {
  return `/room-service?slug=${encodeURIComponent(slug)}`;
}

export function staffHomePath(
  role: "kitchen" | "reception" | "owner",
  slug: string,
  venue: "restaurant" | "hotel" = "restaurant",
) {
  if (venue === "hotel") {
    if (role === "reception") return frontDeskHref(slug);
    if (role === "kitchen") return roomServiceHref(slug);
    return hotelOwnerHref(slug);
  }
  if (role === "kitchen") return kitchenHref(slug);
  if (role === "reception") return receptionHref(slug);
  return ownerHref(slug);
}
