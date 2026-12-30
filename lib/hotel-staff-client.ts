export function staffSessionCanOpenHotel(
  user: { slug?: string; hotelSlugs?: string[] } | null | undefined,
  slug: string,
) {
  if (!user?.slug) return false;
  if (user.slug === slug) return true;
  return Array.isArray(user.hotelSlugs) && user.hotelSlugs.includes(slug);
}
