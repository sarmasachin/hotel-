import { signupFieldsForError, validateHotelSignup } from "@/lib/auth-validate";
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
  const checked = validateHotelSignup(input);
  if (!checked.ok) return checked;
  const { ownerName, email, password, hotelName, slug, reception, phone, address } = checked.data;

  const hotel = createOwnerHotel({
    ownerEmail: email,
    name: hotelName,
    slug,
    reception,
    phone,
    address,
  });
  if (!hotel.ok) return { ...hotel, fields: signupFieldsForError(hotel.error) };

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
    return { ...owner, fields: signupFieldsForError(owner.error) };
  }

  startOwnerTrial(email);

  return {
    ok: true as const,
    hotel: hotel.hotel,
    owner: { email: owner.email, slug: owner.slug, name: ownerName },
    staff: hotel.staff,
  };
}
