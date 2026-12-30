function guestQuery(table: string | null, takeaway?: boolean, delivery?: boolean) {
  const query = new URLSearchParams();
  if (delivery) query.set("delivery", "1");
  else {
    if (table) query.set("table", table);
    if (takeaway) query.set("takeaway", "1");
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

export function menuHref(slug: string, table: string | null, takeaway?: boolean, delivery?: boolean) {
  return `/${slug}${guestQuery(table, takeaway, delivery)}`;
}

export function cartHref(slug: string, table: string | null, takeaway?: boolean, delivery?: boolean) {
  return `/${slug}/cart${guestQuery(table, takeaway, delivery)}`;
}

export function payHref(slug: string, table: string | null, takeaway?: boolean, delivery?: boolean) {
  return `/${slug}/pay${guestQuery(table, takeaway, delivery)}`;
}

export function successHref(slug: string, table: string | null, takeaway?: boolean, delivery?: boolean) {
  return `/${slug}/success${guestQuery(table, takeaway, delivery)}`;
}

export function trackHref(slug: string, table: string | null, takeaway?: boolean, delivery?: boolean) {
  return `/${slug}/track${guestQuery(table, takeaway, delivery)}`;
}

export function reserveHref(slug: string) {
  return `/${slug}/reserve`;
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

export function waiterHref(slug: string) {
  return `/waiter?slug=${encodeURIComponent(slug)}`;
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

export function housekeepingHref(slug: string) {
  return `/housekeeping?slug=${encodeURIComponent(slug)}`;
}

export function staffHomePath(
  role: "kitchen" | "reception" | "waiter" | "owner" | "housekeeping",
  slug: string,
  venue: "restaurant" | "hotel" = "restaurant",
) {
  if (venue === "hotel") {
    if (role === "reception") return frontDeskHref(slug);
    if (role === "kitchen") return roomServiceHref(slug);
    if (role === "housekeeping") return housekeepingHref(slug);
    return hotelOwnerHref(slug);
  }
  if (role === "kitchen") return kitchenHref(slug);
  if (role === "reception") return receptionHref(slug);
  if (role === "waiter") return waiterHref(slug);
  return ownerHref(slug);
}
