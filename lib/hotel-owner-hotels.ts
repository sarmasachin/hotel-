import { defaultServiceItems } from "@/lib/hotel-menu-seed";
import {
  deleteExtraHotel,
  listOwnedHotelSlugs,
  ownerCanUseHotel,
  saveExtraHotel,
} from "@/lib/hotel-properties";
import { getHotelSettings, hotels, registerHotelProperty, unregisterHotelProperty, updateHotelSettings } from "@/lib/hotel-store";
import { DEFAULT_HOTEL_RATES } from "@/lib/hotel-billing-settings";
import { removeHotelBookingsForSlug } from "@/lib/hotel-bookings";
import { removeHotelFeedbackForSlug } from "@/lib/hotel-feedback";
import { removeHotelRoomRequestsForSlug } from "@/lib/hotel-room-requests";
import { removeHotelStaffForSlug, seedDefaultHotelStaff } from "@/lib/hotel-staff-admin";
import { deleteHotelRoomPhoto } from "@/lib/hotel-room-photo";

const RESERVED = new Set([
  "himalayan-roost",
  "annapurna",
  "login",
  "api",
  "hotel-owner",
  "front-desk",
  "room-service",
  "housekeeping",
  "owner",
  "kitchen",
  "reception",
  "waiter",
]);

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function listOwnerHotels(ownerEmail: string, homeSlug: string) {
  return listOwnedHotelSlugs(ownerEmail, homeSlug)
    .map((slug) => {
      const settings = getHotelSettings(slug);
      if (!settings) return null;
      return {
        slug,
        name: settings.name,
        reception: settings.reception,
        phone: settings.phone || "",
        address: settings.address || "",
        roomCount: settings.roomCount,
      };
    })
    .filter(
      (row): row is { slug: string; name: string; reception: string; phone: string; address: string; roomCount: number } =>
        !!row,
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createOwnerHotel(input: {
  ownerEmail: string;
  homeSlug?: string;
  name?: string;
  slug?: string;
  reception?: string;
  phone?: string;
  address?: string;
}) {
  const name = (input.name || "").trim();
  const slug = slugify(input.slug || name);
  const reception = (input.reception || "").trim() || "Reception";
  const phone = (input.phone || "").trim();
  const address = (input.address || "").trim();
  if (name.length < 2 || name.length > 80) return { ok: false as const, error: "Enter a hotel name (2–80 chars)." };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3) {
    return { ok: false as const, error: "Hotel link must be 3–40 letters, numbers, or hyphens." };
  }
  if (RESERVED.has(slug) || hotels()[slug]) return { ok: false as const, error: "That hotel link is already used." };
  if (reception.length < 2 || reception.length > 120) {
    return { ok: false as const, error: "Enter a reception line (2–120 chars)." };
  }
  if (phone.length > 40) return { ok: false as const, error: "Phone is too long." };
  if (address.length > 160) return { ok: false as const, error: "Address is too long." };

  const property = {
    name,
    venueTypes: ["hotel" as const],
    reception,
    phone,
    address,
    roomServiceOpen: true,
    checkInTime: "14:00",
    checkOutTime: "11:00",
    roomRates: { ...DEFAULT_HOTEL_RATES },
    gstPercent: 5,
    gstin: "",
    heroImage: "/hotel/room-hero.jpg",
    serviceCategories: [
      "Beverages",
      "Breakfast",
      "Snacks",
      "Chinese",
      "Salads",
      "Veg",
      "Roti & Rice",
      "Non-veg",
      "Desserts",
    ],
    serviceItems: structuredClone(defaultServiceItems),
    rooms: [],
  };
  registerHotelProperty(slug, property);
  saveExtraHotel(slug, input.ownerEmail, property);
  const staff = seedDefaultHotelStaff(slug, name);
  return { ok: true as const, hotel: { slug, name, roomCount: 0 }, staff };
}

export function updateOwnerHotel(input: {
  ownerEmail: string;
  homeSlug: string;
  slug?: string;
  name?: string;
  reception?: string;
  phone?: string;
  address?: string;
}) {
  const slug = (input.slug || "").trim().toLowerCase();
  if (!slug || !ownerCanUseHotel(input.ownerEmail, input.homeSlug, slug) || !getHotelSettings(slug)) {
    return { ok: false as const, error: "That hotel is not on this owner account." };
  }
  const name = (input.name || "").trim();
  const reception = (input.reception || "").trim() || "Reception";
  const phone = (input.phone || "").trim();
  const address = (input.address || "").trim();
  if (name.length < 2 || name.length > 80) {
    return { ok: false as const, error: "Enter a hotel name (2–80 chars)." };
  }
  if (reception.length < 2 || reception.length > 120) {
    return { ok: false as const, error: "Enter a reception line (2–120 chars)." };
  }
  if (phone.length > 40) return { ok: false as const, error: "Phone is too long." };
  if (address.length > 160) return { ok: false as const, error: "Address is too long." };
  const saved = updateHotelSettings(slug, { name, reception, phone, address });
  if (!saved) return { ok: false as const, error: "Couldn't update hotel details right now." };
  return {
    ok: true as const,
    hotel: {
      slug,
      name: saved.name,
      reception: saved.reception,
      phone: saved.phone || "",
      address: saved.address || "",
      roomCount: saved.roomCount,
    },
  };
}

export function deleteOwnerHotel(ownerEmail: string, homeSlug: string, slugRaw: string) {
  const slug = slugRaw.trim().toLowerCase();
  const home = homeSlug.trim().toLowerCase();
  if (!slug || slug === home || slug === "himalayan-roost") {
    return { ok: false as const, error: "The home hotel cannot be deleted." };
  }
  if (!ownerCanUseHotel(ownerEmail, home, slug) || !getHotelSettings(slug)) {
    return { ok: false as const, error: "That hotel is not on this owner account." };
  }
  for (const room of hotels()[slug]?.rooms || []) {
    deleteHotelRoomPhoto(slug, room.roomToken);
  }
  unregisterHotelProperty(slug);
  deleteExtraHotel(slug);
  removeHotelStaffForSlug(slug);
  removeHotelBookingsForSlug(slug);
  removeHotelRoomRequestsForSlug(slug);
  removeHotelFeedbackForSlug(slug);
  return { ok: true as const, slug, homeSlug: home };
}

export function switchOwnerHotel(ownerEmail: string, homeSlug: string, slugRaw: string) {
  const slug = slugRaw.trim().toLowerCase();
  if (!ownerCanUseHotel(ownerEmail, homeSlug, slug) || !getHotelSettings(slug)) {
    return { ok: false as const, error: "That hotel is not on this owner account." };
  }
  return { ok: true as const, slug };
}
