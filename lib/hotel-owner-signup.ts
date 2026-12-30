import { startOwnerTrial } from "@/lib/hotel-owner-billing";
import { createOwnerHotel } from "@/lib/hotel-owner-hotels";
import { deleteExtraHotel } from "@/lib/hotel-properties";
import { unregisterHotelProperty } from "@/lib/hotel-store";
import {
  createHotelOwnerAccount,
  removeHotelOwnerForSlug,
  removeHotelStaffForSlug,
} from "@/lib/hotel-staff-admin";

export function signupHotelOwner(input: {
  ownerName?: string;
  email?: string;
  password?: string;
  hotelName?: string;
  slug?: string;
  reception?: string;
  phone?: string;
  address?: string;
}) {
  const ownerName = (input.ownerName || "").trim();
  const email = (input.email || "").trim().toLowerCase();
  const password = input.password || "";
  if (ownerName.length < 2 || ownerName.length > 60) {
    return { ok: false as const, error: "Enter an owner name (2–60 chars)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { ok: false as const, error: "Enter a valid owner email." };
  }
  if (password.trim().length < 8 || password.trim().length > 200) {
    return { ok: false as const, error: "Password must be 8–200 characters." };
  }

  const hotel = createOwnerHotel({
    ownerEmail: email,
    name: input.hotelName,
    slug: input.slug,
    reception: input.reception,
    phone: input.phone,
    address: input.address,
  });
  if (!hotel.ok) return hotel;

  const owner = createHotelOwnerAccount({
    slug: hotel.hotel.slug,
    email,
    name: ownerName,
    password,
  });
  if (!owner.ok) {
    unregisterHotelProperty(hotel.hotel.slug);
    deleteExtraHotel(hotel.hotel.slug);
    removeHotelStaffForSlug(hotel.hotel.slug);
    removeHotelOwnerForSlug(hotel.hotel.slug);
    return owner;
  }

  startOwnerTrial(email);

  return {
    ok: true as const,
    hotel: hotel.hotel,
    owner: { email: owner.email, slug: owner.slug, name: ownerName },
    staff: hotel.staff,
  };
}
