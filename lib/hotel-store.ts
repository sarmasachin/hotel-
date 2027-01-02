import {
  defaultHousekeepingForSeed,
  parseHousekeepingStatus,
} from "@/lib/hotel-housekeeping";
import {
  countStayGuests,
  maskEmail,
  maskGuestName,
  maskSecret,
} from "@/lib/hotel-room-view";
import { defaultServiceItems } from "@/lib/hotel-menu-seed";
import { hotelSeed } from "@/lib/hotel-home-seed";
import { sharedRevision } from "@/lib/shared-store";
import {
  DEFAULT_CHECK_IN_TIME,
  DEFAULT_CHECK_OUT_TIME,
  hotelClockOrDefault,
  parseHotelClock,
} from "@/lib/hotel-stay-times";
import {
  loadExtraHotelMap,
  loadHomeHotel,
  saveExtraHotelProperty,
  saveHomeHotel,
} from "@/lib/hotel-properties";
import { normalizeHotelRoomFields, roomMaxGuests } from "@/lib/hotel-room-fields";
import {
  parseHotelRoomType,
  type DemoHotel,
  type DemoHotelPublic,
  type RoomServiceCategory,
  type RoomServiceItem,
  type VenueType,
} from "@/lib/hotel-types";

type RoomSeed = Omit<DemoHotel, "slug" | "name" | "venueTypes" | "reception" | "heroImage" | "serviceCategories" | "serviceItems">;

type HotelProperty = {
  name: string;
  venueTypes: VenueType[];
  reception: string;
  phone: string;
  address: string;
  roomServiceOpen: boolean;
  checkInTime?: string;
  checkOutTime?: string;
  roomRates?: Partial<Record<string, number>>;
  gstPercent?: number;
  gstin?: string;
  upiId?: string;
  prepTimeLabel?: string;
  disabledServices?: string[];
  weekendPercent?: number;
  seasonalRates?: { id: string; name: string; startDate: string; endDate: string; percent: number }[];
  heroImage: string;
  serviceCategories: RoomServiceCategory[];
  serviceItems: RoomServiceItem[];
  rooms: RoomSeed[];
};

type HotelGlobal = typeof globalThis & {
  __demoHotelDb?: Record<string, HotelProperty>;
  __demoHotelRev?: string;
};

function hotelStoreRevision() {
  return `${sharedRevision("hotel-home.json")}|${sharedRevision("hotel-properties.json")}`;
}

function loadHotelDb() {
  const db = structuredClone(hotelSeed) as Record<string, HotelProperty>;
  const home = loadHomeHotel();
  if (home) {
    if (
      Array.isArray(home.serviceItems) &&
      home.serviceItems.length >= 70 &&
      home.serviceItems.some((item) => item.id === "beverages-ginger-tea")
    ) {
      home.serviceItems = structuredClone(defaultServiceItems);
      saveHomeHotel(home);
    }
    db["himalayan-roost"] = home;
  }
  for (const [slug, property] of Object.entries(loadExtraHotelMap())) {
    db[slug] = property;
  }
  return db;
}

/** Shared across API + RSC; reloads when another instance writes the shared store. */
function hotels(): Record<string, HotelProperty> {
  const g = globalThis as HotelGlobal;
  const rev = hotelStoreRevision();
  if (!g.__demoHotelDb || g.__demoHotelRev !== rev) {
    g.__demoHotelDb = loadHotelDb();
    g.__demoHotelRev = rev;
  }
  for (const property of Object.values(g.__demoHotelDb)) {
    if (!Array.isArray(property.serviceItems) || property.serviceItems.length === 0) {
      property.serviceItems = structuredClone(defaultServiceItems);
    }
    if (typeof property.phone !== "string") property.phone = "";
    if (typeof property.address !== "string") property.address = "";
    if (typeof property.roomServiceOpen !== "boolean") property.roomServiceOpen = true;
    if (!parseHotelClock(property.checkInTime)) property.checkInTime = DEFAULT_CHECK_IN_TIME;
    if (!parseHotelClock(property.checkOutTime)) property.checkOutTime = DEFAULT_CHECK_OUT_TIME;
    if (!property.roomRates || typeof property.roomRates !== "object") property.roomRates = {};
    if (typeof property.gstPercent !== "number" || !Number.isFinite(property.gstPercent)) property.gstPercent = 5;
    if (typeof property.gstin !== "string") property.gstin = "";
    if (typeof property.prepTimeLabel !== "string" || !property.prepTimeLabel.trim()) {
      property.prepTimeLabel = "~20–25 min";
    }
    if (!Array.isArray(property.disabledServices)) property.disabledServices = [];
    if (typeof property.weekendPercent !== "number" || !Number.isFinite(property.weekendPercent)) {
      property.weekendPercent = 0;
    }
    if (!Array.isArray(property.seasonalRates)) property.seasonalRates = [];
    for (const room of property.rooms || []) {
      if (!parseHotelRoomType(room.roomType)) {
        room.roomType = "Standard";
      }
      normalizeHotelRoomFields(room);
      if (!parseHousekeepingStatus(room.housekeeping)) {
        room.housekeeping = defaultHousekeepingForSeed();
      }
      if (typeof room.nightlyRate !== "number" || !(room.nightlyRate > 0)) {
        room.nightlyRate = undefined;
      }
      if (typeof room.folioAdvance !== "number" || room.folioAdvance < 0) {
        room.folioAdvance = 0;
      }
      if (!Array.isArray(room.folioExtras)) room.folioExtras = [];
      if (!Array.isArray(room.stayGuests)) {
        room.stayGuests =
          room.guestName && room.guestName !== "Vacant"
            ? [
                {
                  id: `sg-${room.room}-1`,
                  name: room.guestName,
                  age: 30,
                  kind: "adult" as const,
                },
              ]
            : [];
      }
    }
  }
  return g.__demoHotelDb;
}

function findRoom(slug: string, token?: string): DemoHotel | null {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const t = token?.trim();
  if (!t) return null;
  const room = found.rooms.find((entry) => entry.roomToken === t);
  if (!room) return null;
  return {
    slug,
    name: found.name,
    venueTypes: found.venueTypes,
    reception: found.reception,
    heroImage: found.heroImage,
    serviceCategories: found.serviceCategories,
    ...room,
    roomServiceOpen: found.roomServiceOpen !== false,
    prepTimeLabel: found.prepTimeLabel?.trim() || "~20–25 min",
    disabledServices: Array.isArray(found.disabledServices) ? found.disabledServices : [],
    serviceItems: found.serviceItems,
  };
}

/** Full room+guest record — server only / unlock session */
export function getDemoHotel(slug: string, token?: string): DemoHotel | null {
  return findRoom(slug, token);
}

/** Point 3 public page payload — never includes clear PII or Wi‑Fi password */
export function getDemoHotelPublic(slug: string, token?: string): DemoHotelPublic | null {
  const hotel = findRoom(slug, token);
  if (!hotel) return null;
  return {
    slug: hotel.slug,
    name: hotel.name,
    venueTypes: hotel.venueTypes,
    roomToken: hotel.roomToken,
    stayId: hotel.stayId,
    reception: hotel.reception,
    checkInAt: hotel.checkInAt,
    checkOutAt: hotel.checkOutAt,
    heroImage: hotel.heroImage,
    guestNameMasked: maskGuestName(hotel.guestName),
    guestEmailMasked: maskEmail(hotel.guestEmail),
    checkInMasked: maskSecret(hotel.checkIn),
    checkOutMasked: maskSecret(hotel.checkOut),
    qrPaused: hotel.qrPaused === true,
  };
}

export function getDemoHotelMeta(slug: string): Pick<DemoHotel, "name"> | null {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  return { name: found.name };
}

export function getHotelSettings(slug: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  return {
    slug,
    name: found.name,
    reception: found.reception,
    phone: found.phone || "",
    address: found.address || "",
    roomServiceOpen: found.roomServiceOpen !== false,
    checkInTime: hotelClockOrDefault(found.checkInTime, DEFAULT_CHECK_IN_TIME),
    checkOutTime: hotelClockOrDefault(found.checkOutTime, DEFAULT_CHECK_OUT_TIME),
    prepTimeLabel: found.prepTimeLabel?.trim() || "~20–25 min",
    disabledServices: Array.isArray(found.disabledServices) ? found.disabledServices : [],
    roomCount: found.rooms.length,
  };
}

export function isHotelRoomServiceOpen(slug: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return false;
  return found.roomServiceOpen !== false;
}

export function updateHotelSettings(
  slug: string,
  patch: {
    name?: string;
    reception?: string;
    phone?: string;
    address?: string;
    roomServiceOpen?: boolean;
    checkInTime?: string;
    checkOutTime?: string;
    prepTimeLabel?: string;
    disabledServices?: string[];
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const name = patch.name?.trim();
  const reception = patch.reception?.trim();
  const phone = patch.phone?.trim();
  const address = patch.address?.trim();
  if (name !== undefined) {
    if (name.length < 2 || name.length > 80) return null;
    found.name = name;
  }
  if (reception !== undefined) {
    if (reception.length < 2 || reception.length > 120) return null;
    found.reception = reception;
  }
  if (phone !== undefined) {
    if (phone.length > 40) return null;
    found.phone = phone;
  }
  if (address !== undefined) {
    if (address.length > 160) return null;
    found.address = address;
  }
  if (typeof patch.roomServiceOpen === "boolean") {
    found.roomServiceOpen = patch.roomServiceOpen;
  }
  if (patch.checkInTime !== undefined) {
    const checkInTime = parseHotelClock(patch.checkInTime);
    if (!checkInTime) return null;
    found.checkInTime = checkInTime;
  }
  if (patch.checkOutTime !== undefined) {
    const checkOutTime = parseHotelClock(patch.checkOutTime);
    if (!checkOutTime) return null;
    found.checkOutTime = checkOutTime;
  }
  if (patch.prepTimeLabel !== undefined) {
    const label = patch.prepTimeLabel.replace(/\s+/g, " ").trim();
    if (label.length < 2 || label.length > 30) return null;
    found.prepTimeLabel = label;
  }
  if (patch.disabledServices !== undefined) {
    if (!Array.isArray(patch.disabledServices)) return null;
    found.disabledServices = [...new Set(patch.disabledServices.map((s) => String(s || "").trim().toLowerCase()).filter(Boolean))].slice(0, 20);
  }
  persistCustomHotel(slug);
  return getHotelSettings(slug);
}

/** Owner board payload — room tokens + QR paths (never guest Wi‑Fi until regenerate). */
export function listHotelOwnerRooms(slug: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  return {
    slug,
    name: found.name,
    reception: found.reception,
    rooms: found.rooms.map((room) => ({
      room: room.room,
      roomLabel: room.roomLabel,
      roomType: room.roomType || "Standard",
      roomToken: room.roomToken,
      stayId: room.stayId,
      checkInAt: room.checkInAt,
      checkOutAt: room.checkOutAt,
      housekeeping: parseHousekeepingStatus(room.housekeeping) || "ready",
      guestNameMasked: maskGuestName(room.guestName),
      wifiName: room.wifiName,
      floor: room.floor || "",
      maxGuests: roomMaxGuests(room),
      bedType: room.bedType || "",
      roomStatus: room.roomStatus === "out_of_order" ? "out_of_order" : "available",
      qrPaused: room.qrPaused === true,
      nightlyRate: typeof room.nightlyRate === "number" && room.nightlyRate > 0 ? Math.round(room.nightlyRate) : 0,
      qrPath: `/${slug}/room?t=${encodeURIComponent(room.roomToken)}`,
    })),
  };
}

/** Front desk board — stay window + masked guest (never Wi‑Fi password / clear PII). */
export function listFrontDeskRooms(slug: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  return {
    slug,
    name: found.name,
    reception: found.reception,
    rooms: found.rooms.map((room) => ({
      room: room.room,
      roomLabel: room.roomLabel,
      roomType: room.roomType || "Standard",
      roomToken: room.roomToken,
      stayId: room.stayId,
      checkInAt: room.checkInAt,
      checkOutAt: room.checkOutAt,
      housekeeping: parseHousekeepingStatus(room.housekeeping) || "ready",
      roomStatus: room.roomStatus === "out_of_order" ? "out_of_order" : "available",
      maxGuests: roomMaxGuests(room),
      guestNameMasked: maskGuestName(room.guestName),
      guestEmailMasked: maskEmail(room.guestEmail),
      stayGuests: (room.stayGuests || []).map((guest) => ({ ...guest })),
      guestCounts: countStayGuests(room.stayGuests || []),
      qrPath: `/${slug}/room?t=${encodeURIComponent(room.roomToken)}`,
    })),
  };
}

export function registerHotelProperty(slug: string, property: HotelProperty) {
  hotels()[slug] = property;
}

export function persistCustomHotel(slug: string) {
  const key = slug.trim().toLowerCase();
  if (!key) return;
  const property = hotels()[key];
  if (!property) return;
  if (key === "himalayan-roost") {
    saveHomeHotel(property);
  } else {
    saveExtraHotelProperty(key, property);
  }
  (globalThis as HotelGlobal).__demoHotelRev = hotelStoreRevision();
}

export function unregisterHotelProperty(slug: string) {
  const key = slug.trim().toLowerCase();
  if (!key || key === "himalayan-roost") return false;
  if (!hotels()[key]) return false;
  delete hotels()[key];
  return true;
}

export type { RoomSeed, HotelProperty };
export { hotels, findRoom };
