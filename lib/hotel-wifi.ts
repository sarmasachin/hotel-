/** Guest Wi‑Fi labels follow the hotel name. */

export function hotelWifiName(hotelName: string, slug: string) {
  const key = slug.trim().toLowerCase();
  if (key === "himalayan-roost") return "QorMenu-Guest";
  const base = (hotelName || key)
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 22);
  return `${base || "Hotel"}-Guest`;
}

export function nextHotelWifiPassword(slug: string, room: string) {
  const key = slug.trim().toLowerCase();
  const prefix =
    key === "himalayan-roost"
      ? "QorMenu"
      : key.replace(/[^a-z0-9]/g, "").slice(0, 8) || "Hotel";
  const label = prefix.charAt(0).toUpperCase() + prefix.slice(1);
  return `${label}${room}${Math.floor(1000 + Math.random() * 9000)}`;
}

export function resolvedHotelWifiName(
  slug: string,
  hotelName: string,
  current: string | undefined,
) {
  const key = slug.trim().toLowerCase();
  if (key === "himalayan-roost") return current && current !== "Himalayan-Guest" ? current : "QorMenu-Guest";
  if (!current || current === "Himalayan-Guest" || current === "QorMenu-Guest") return hotelWifiName(hotelName, key);
  return current;
}
