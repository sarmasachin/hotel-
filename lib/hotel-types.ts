import type { HousekeepingStatus } from "@/lib/hotel-housekeeping";

export type { HousekeepingStatus } from "@/lib/hotel-housekeeping";
export type VenueType = "restaurant" | "hotel";

/** Point 3 folio extras — kept loose here to avoid circular imports with hotel-folio */
export type RoomFolioExtra = {
  id: string;
  label: string;
  amount: number;
};

export type RoomServiceCategory = string;

/** Portion size — how many guests this dish is meant for */
export type RoomServiceServes = "1" | "2" | "3" | "group";

export type RoomServiceItem = {
  id: string;
  name: string;
  category: RoomServiceCategory;
  price: number;
  detail?: string;
  /** 1 / 2 / 3 persons, or group platter */
  serves?: RoomServiceServes;
  image: string;
  soldOut?: boolean;
};

export const roomServiceServesOptions: { value: RoomServiceServes; label: string }[] = [
  { value: "1", label: "1 person" },
  { value: "2", label: "2 persons" },
  { value: "3", label: "3 persons" },
  { value: "group", label: "Group" },
];

export function formatRoomServiceServes(serves?: RoomServiceServes | null) {
  const value = serves || "1";
  return roomServiceServesOptions.find((entry) => entry.value === value)?.label || "1 person";
}

export function parseRoomServiceServes(raw: unknown): RoomServiceServes | null {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "1" || value === "2" || value === "3" || value === "group") return value;
  return null;
}

export type HotelRoomType = "Standard" | "Deluxe" | "Suite" | "Family" | "Premium";

export const hotelRoomTypeOptions: HotelRoomType[] = [
  "Standard",
  "Deluxe",
  "Suite",
  "Family",
  "Premium",
];

export function parseHotelRoomType(raw: unknown): HotelRoomType | null {
  const value = String(raw || "").trim();
  return (hotelRoomTypeOptions as string[]).includes(value) ? (value as HotelRoomType) : null;
}

export type StayGuestKind = "adult" | "child";

export type StayGuest = {
  id: string;
  name: string;
  age: number;
  kind: StayGuestKind;
};

export type StayGuestInput = {
  name?: string;
  age?: number;
  kind?: string;
};

export function parseStayGuestKind(raw: unknown): StayGuestKind | null {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "adult" || value === "child") return value;
  return null;
}

export function formatStayGuestKind(kind?: StayGuestKind | null) {
  return kind === "child" ? "Child" : "Adult";
}

export type DemoHotel = {
  slug: string;
  name: string;
  venueTypes: VenueType[];
  /** Forever door QR token — does not change per guest */
  roomToken: string;
  /** Current stay id — changes on each check-in / checkout cycle */
  stayId: string;
  wifiName: string;
  wifiPassword: string;
  reception: string;
  checkIn: string;
  checkOut: string;
  checkInAt: string;
  checkOutAt: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  /** Party on this stay — ages + adult/child (desk editable) */
  stayGuests: StayGuest[];
  room: string;
  roomLabel: string;
  roomType: HotelRoomType;
  floor?: string;
  maxGuests?: number;
  bedType?: string;
  roomStatus?: "available" | "out_of_order";
  /** When true, door QR is temporarily paused (no new unlocks, orders, or requests). */
  qrPaused?: boolean;
  /** Dirty → Cleaning → Ready (Point 2 property ops) */
  housekeeping?: HousekeepingStatus;
  /** Point 3 — nightly rate override (else type default) */
  nightlyRate?: number;
  folioAdvance?: number;
  folioDiscount?: number;
  folioDiscountReason?: string;
  folioExtras?: RoomFolioExtra[];
  folioSettledAt?: string | null;
  folioSettledMethod?: "cash" | "upi" | "card" | "split" | null;
  folioSplitPayments?: { method: "cash" | "upi" | "card"; amount: number }[];
  folioBillId?: string | null;
  lastFolioBill?: Record<string, unknown> | null;
  /** Desk event stamps for Point 5 reports (not stay window labels) */
  lastCheckInAt?: string | null;
  lastCheckoutAt?: string | null;
  /** Property-level flag from hotel control — guests cannot order when false */
  roomServiceOpen?: boolean;
  prepTimeLabel?: string;
  disabledServices?: string[];
  heroImage: string;
  serviceCategories: RoomServiceCategory[];
  serviceItems: RoomServiceItem[];
};

/** Point 3: locked page payload — no clear guest/Wi‑Fi/room/date secrets */
export type DemoHotelPublic = {
  slug: string;
  name: string;
  venueTypes: VenueType[];
  roomToken: string;
  stayId: string;
  reception: string;
  /** ISO only for stay-phase clock — not shown in UI */
  checkInAt: string;
  checkOutAt: string;
  heroImage: string;
  guestNameMasked: string;
  guestEmailMasked: string;
  checkInMasked: string;
  checkOutMasked: string;
  qrPaused?: boolean;
};

export const roomServiceTabs = [
  "Beverages",
  "Breakfast",
  "Snacks",
  "Chinese",
  "Salads",
  "Veg",
  "Roti & Rice",
  "Non-veg",
  "Desserts",
  "Menu",
] as const;
export type RoomServiceTab = (typeof roomServiceTabs)[number];
