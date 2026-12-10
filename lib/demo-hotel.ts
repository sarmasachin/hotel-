import {
  canCheckInWithHousekeeping,
  defaultHousekeepingForSeed,
  housekeepingAfterCheckout,
  parseHousekeepingStatus,
  type HousekeepingStatus,
} from "@/lib/hotel-housekeeping";

export type { HousekeepingStatus } from "@/lib/hotel-housekeeping";
export type VenueType = "restaurant" | "hotel";

/** Point 3 folio extras — kept loose here to avoid circular imports with hotel-folio */
export type RoomFolioExtra = {
  id: string;
  label: string;
  amount: number;
};

export type RoomServiceCategory =
  | "Beverages"
  | "Breakfast"
  | "Snacks"
  | "Chinese"
  | "Salads"
  | "Veg"
  | "Roti & Rice"
  | "Non-veg"
  | "Desserts";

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
  /** Dirty → Cleaning → Ready (Point 2 property ops) */
  housekeeping?: HousekeepingStatus;
  /** Point 3 — nightly rate override (else type default) */
  nightlyRate?: number;
  folioAdvance?: number;
  folioExtras?: RoomFolioExtra[];
  folioSettledAt?: string | null;
  folioSettledMethod?: "cash" | "upi" | "card" | null;
  folioBillId?: string | null;
  lastFolioBill?: Record<string, unknown> | null;
  /** Desk event stamps for Point 5 reports (not stay window labels) */
  lastCheckInAt?: string | null;
  lastCheckoutAt?: string | null;
  /** Property-level flag from hotel control — guests cannot order when false */
  roomServiceOpen?: boolean;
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

const img = (file: string) => `/hotel/menu/${file}`;
const rest = (file: string) => `/menu/${file}`;

function item(
  category: RoomServiceCategory,
  name: string,
  price: number,
  image: string,
  detail?: string,
): RoomServiceItem {
  return {
    id: `${category}-${name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
    name,
    category,
    price,
    detail,
    image,
  };
}

/** Menu from Himalayan_Roost_Menu_Cinematic_Color.pdf */
const defaultServiceItems: RoomServiceItem[] = [
  item("Beverages", "Tea", 39, img("tea.jpg")),
  item("Beverages", "Ginger Tea", 49, img("tea.jpg")),
  item("Beverages", "Lemon Tea", 49, img("tea.jpg")),
  item("Beverages", "Mint Tea", 49, img("tea.jpg")),
  item("Beverages", "Masala Tea", 49, rest("chai.jpg")),
  item("Beverages", "Coffee", 69, img("coffee.jpg")),
  item("Beverages", "Black Coffee", 39, img("coffee.jpg")),
  item("Beverages", "Hot Milk", 49, img("milk.jpg")),
  item("Beverages", "Hot Chocolate", 249, img("hot-chocolate.jpg")),
  item("Beverages", "Cornflakes with Milk", 249, img("cornflakes.jpg")),

  item("Breakfast", "Plain Slice", 19, img("toast.jpg"), "2 pcs"),
  item("Breakfast", "Butter Toast", 79, img("toast.jpg")),
  item("Breakfast", "Jam Toast", 79, img("toast.jpg")),
  item("Breakfast", "Butter Jam Toast", 119, img("toast.jpg")),
  item("Breakfast", "Plain Parantha", 49, img("parantha.jpg")),
  item("Breakfast", "Aloo / Gobhi Parantha", 89, img("parantha.jpg")),
  item("Breakfast", "Paneer Parantha", 99, img("parantha.jpg")),
  item("Breakfast", "Veg. Tomato Grilled Sandwich", 159, img("sandwich.jpg")),
  item("Breakfast", "Cheese Sandwich", 179, img("sandwich.jpg")),
  item("Breakfast", "Chicken Sandwich", 249, img("sandwich.jpg")),
  item("Breakfast", "Poori Bhaji", 249, img("poori.jpg"), "3 pcs"),
  item("Breakfast", "Channa Bhatura", 249, img("bhatura.jpg"), "2 pcs"),
  item("Breakfast", "Plain Omelette", 99, img("omelette.jpg")),
  item("Breakfast", "Masala Omelette", 149, img("omelette.jpg")),
  item("Breakfast", "Boiled Eggs", 99, rest("egg-thali.jpg"), "2 pcs"),
  item("Breakfast", "Egg Bhurji", 149, rest("egg-curry.jpg")),

  item("Snacks", "Finger Chips (Fries)", 199, img("fries.jpg")),
  item("Snacks", "Veg. Pakoda", 169, img("pakoda.jpg")),
  item("Snacks", "Paneer Pakoda", 199, img("pakoda.jpg"), "8 pcs"),
  item("Snacks", "Chicken Pakoda", 299, rest("chicken-65.jpg"), "6 pcs"),
  item("Snacks", "Chicken Cutlets", 299, img("cutlet.jpg")),
  item("Snacks", "Cheese Cutlets", 249, img("cutlet.jpg")),
  item("Snacks", "Chicken Nuggets", 349, img("nuggets.jpg")),

  item("Chinese", "Veg. Fried Rice", 179, img("fried-rice.jpg")),
  item("Chinese", "Egg Fried Rice", 199, img("fried-rice.jpg")),
  item("Chinese", "Chicken Fried Rice", 299, img("fried-rice.jpg")),
  item("Chinese", "Veg. Chowmein", 149, img("noodles.jpg")),
  item("Chinese", "Egg Chowmein", 249, img("noodles.jpg")),
  item("Chinese", "Chicken Chowmein", 299, img("noodles.jpg")),
  item("Chinese", "Mushroom Chilli", 299, img("mushroom.jpg")),
  item("Chinese", "Chilli Paneer", 349, rest("paneer-tikka.jpg")),
  item("Chinese", "Chilli Chicken (Half)", 349, img("chilli.jpg")),
  item("Chinese", "Chilli Chicken (Full)", 549, img("chilli.jpg")),
  item("Chinese", "Veg. Manchurian", 249, img("manchurian.jpg")),
  item("Chinese", "Chicken Manchurian", 549, img("manchurian.jpg")),

  item("Salads", "Onion Salad", 79, img("salad.jpg")),
  item("Salads", "Green Salad", 119, img("salad.jpg")),
  item("Salads", "Plain Raita", 99, img("raita-v2.jpg")),
  item("Salads", "Veg. Raita", 149, img("raita-v2.jpg")),
  item("Salads", "Boondi Raita", 179, img("raita-v2.jpg")),
  item("Salads", "Papad", 19, img("papad.jpg"), "1 pc"),
  item("Salads", "Fried Papad", 39, img("papad.jpg"), "1 pc"),
  item("Salads", "Masala Papad", 99, img("papad.jpg"), "2 pcs"),

  item("Veg", "Rajma Dal", 249, rest("dal-tadka.jpg")),
  item("Veg", "Chana Masala", 249, img("mix-veg.jpg")),
  item("Veg", "Dal Fry", 199, rest("dal-tadka.jpg")),
  item("Veg", "Dal Makhani", 249, rest("dal-tadka.jpg")),
  item("Veg", "Aloo Gobhi", 199, img("aloo.jpg")),
  item("Veg", "Aloo Mutter", 199, img("aloo.jpg")),
  item("Veg", "Mix Veg.", 199, img("mix-veg.jpg")),
  item("Veg", "Veg. Kofta", 249, img("mix-veg.jpg")),
  item("Veg", "Zeera Aloo", 199, img("aloo.jpg")),
  item("Veg", "Kadi Pakoda", 249, img("pakoda.jpg")),
  item("Veg", "Cheese Tomato", 259, rest("paneer-butter.jpg")),
  item("Veg", "Paneer Do Pyaza", 249, rest("paneer-butter.jpg")),
  item("Veg", "Mutter Paneer", 269, rest("paneer-butter.jpg")),
  item("Veg", "Paneer Bhurji", 249, rest("jain-paneer.jpg")),
  item("Veg", "Paneer Butter Masala", 299, rest("paneer-butter.jpg")),
  item("Veg", "Palak Paneer", 249, rest("paneer-tikka.jpg")),
  item("Veg", "Shahi Paneer", 299, rest("paneer-butter.jpg")),
  item("Veg", "Kadai Paneer", 249, rest("paneer-tikka.jpg")),

  item("Roti & Rice", "Plain Roti", 19, rest("roti.jpg")),
  item("Roti & Rice", "Butter Roti", 29, rest("butter-naan.jpg")),
  item("Roti & Rice", "Plain Rice", 119, img("rice.jpg")),
  item("Roti & Rice", "Zeera Rice", 179, img("rice.jpg")),
  item("Roti & Rice", "Veg. Pulao", 219, img("fried-rice.jpg")),
  item("Roti & Rice", "Peas Pulao", 199, img("fried-rice.jpg")),
  item("Roti & Rice", "Veg. Biryani", 299, img("biryani.jpg")),
  item("Roti & Rice", "Egg Pulao", 199, img("fried-rice.jpg")),
  item("Roti & Rice", "Chicken Biryani", 379, img("biryani.jpg")),

  item("Non-veg", "Egg Curry", 199, rest("egg-curry.jpg")),
  item("Non-veg", "Chicken Curry", 349, rest("chicken-curry.jpg"), "6 pcs"),
  item("Non-veg", "Butter Chicken (Half)", 349, img("butter-chicken.jpg")),
  item("Non-veg", "Butter Chicken (Full)", 649, img("butter-chicken.jpg")),
  item("Non-veg", "Kadai Chicken (Half)", 349, rest("chicken-curry.jpg")),
  item("Non-veg", "Kadai Chicken (Full)", 649, rest("chicken-curry.jpg")),

  item("Desserts", "Suji Ka Halwa", 149, img("halwa.jpg")),
  item("Desserts", "Rice Pudding (Kheer)", 149, img("kheer.jpg")),
  item("Desserts", "Semiyan Kheer", 199, img("kheer.jpg")),
  item("Desserts", "Gulab Jamun", 149, rest("gulab-jamun.jpg"), "2 pcs"),
];

/** Forever door QR uses roomToken only — never ?room=204 */
type RoomSeed = Omit<DemoHotel, "slug" | "name" | "venueTypes" | "reception" | "heroImage" | "serviceCategories" | "serviceItems">;

type HotelProperty = {
  name: string;
  venueTypes: VenueType[];
  reception: string;
  phone: string;
  address: string;
  roomServiceOpen: boolean;
  heroImage: string;
  serviceCategories: RoomServiceCategory[];
  serviceItems: RoomServiceItem[];
  rooms: RoomSeed[];
};

/** Rolling demo stay window so unlock/OTP stay active across calendar days. */
function demoStayWindow(room: string, checkInHour: number) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(checkInHour, 0, 0, 0);
  if (start.getTime() > now.getTime()) {
    start.setDate(start.getDate() - 1);
  }
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  end.setHours(11, 0, 0, 0);
  const fmt = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
  const stamp = `${start.getFullYear()}${String(start.getMonth() + 1).padStart(2, "0")}${String(start.getDate()).padStart(2, "0")}`;
  return {
    stayId: `stay-${room}-${stamp}`,
    checkIn: fmt.format(start).replace(",", " ·"),
    checkOut: fmt.format(end).replace(",", " ·"),
    checkInAt: start.toISOString(),
    checkOutAt: end.toISOString(),
  };
}

/** Seed rooms — forever demo QR tokens (restored on process restart). */
const hotelSeed: Record<string, HotelProperty> = {
  "himalayan-roost": {
    name: "The Himalayan Roost",
    venueTypes: ["hotel"],
    reception: "Reception · 82638-76108",
    phone: "82638-76108",
    address: "Mall Road, Manali",
    roomServiceOpen: true,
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
    rooms: [
      {
        roomToken: "hr7k2m9xq4p8w3n1",
        ...demoStayWindow("204", 14),
        wifiName: "Himalayan-Guest",
        wifiPassword: "Roost204Stay",
        guestName: "Aman Sharma",
        guestPhone: "9876543210",
        guestEmail: "aman.sharma@email.com",
        stayGuests: [
          { id: "sg-204-1", name: "Aman Sharma", age: 32, kind: "adult" },
          { id: "sg-204-2", name: "Riya Sharma", age: 8, kind: "child" },
        ],
        room: "204",
        roomLabel: "Room 204",
        roomType: "Deluxe",
      },
      {
        roomToken: "hr5n8q2w7v1x4y6z",
        ...demoStayWindow("205", 15),
        wifiName: "Himalayan-Guest",
        wifiPassword: "Roost205Stay",
        guestName: "Neha Verma",
        guestPhone: "9123456780",
        guestEmail: "neha.verma@email.com",
        stayGuests: [{ id: "sg-205-1", name: "Neha Verma", age: 28, kind: "adult" }],
        room: "205",
        roomLabel: "Room 205",
        roomType: "Standard",
      },
    ],
  },
};

type HotelGlobal = typeof globalThis & {
  __demoHotelDb?: Record<string, HotelProperty>;
};

/** Shared across API + RSC in one Node process (regenerate must mutate same store). */
function hotels(): Record<string, HotelProperty> {
  const g = globalThis as HotelGlobal;
  if (!g.__demoHotelDb) {
    g.__demoHotelDb = structuredClone(hotelSeed);
  }
  for (const property of Object.values(g.__demoHotelDb)) {
    if (!Array.isArray(property.serviceItems) || property.serviceItems.length === 0) {
      property.serviceItems = structuredClone(defaultServiceItems);
    }
    if (typeof property.phone !== "string") property.phone = "";
    if (typeof property.address !== "string") property.address = "";
    if (typeof property.roomServiceOpen !== "boolean") property.roomServiceOpen = true;
    for (const room of property.rooms || []) {
      if (!parseHotelRoomType(room.roomType)) {
        room.roomType = "Standard";
      }
      if (!parseHousekeepingStatus(room.housekeeping)) {
        room.housekeeping = defaultHousekeepingForSeed(room.guestName || "Vacant");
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

export function formatHotelRupee(amount: number) {
  return `₹${amount}`;
}

export function maskGuestName(name: string) {
  return name.replace(/[A-Za-z]/g, "*");
}

export function maskEmail(email: string) {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "***";
  const head = user.slice(0, 1);
  return `${head}***@${domain}`;
}

export function maskSecret(value: string) {
  return "*".repeat(Math.max(8, value.length));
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
  return getHotelSettings(slug);
}

/** Update guest contact on an active stay (desk / owner). */
export function updateRoomGuest(
  slug: string,
  token: string,
  guest: { name: string; phone: string; email: string },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;
  const name = guest.name.trim();
  const phone = guest.phone.replace(/\s/g, "");
  const email = guest.email.trim().toLowerCase();
  if (name.length < 2) return null;
  if (!/^[6-9]\d{9}$/.test(phone)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  room.guestName = name;
  room.guestPhone = phone;
  room.guestEmail = email;
  if (Array.isArray(room.stayGuests) && room.stayGuests.length > 0) {
    room.stayGuests = room.stayGuests.map((entry, index) =>
      index === 0 ? { ...entry, name } : entry,
    );
  }
  return roomSnapshot(room);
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
      guestNameMasked: maskGuestName(room.guestName),
      guestEmailMasked: maskEmail(room.guestEmail),
      stayGuests: (room.stayGuests || []).map((guest) => ({ ...guest })),
      guestCounts: countStayGuests(room.stayGuests || []),
      qrPath: `/${slug}/room?t=${encodeURIComponent(room.roomToken)}`,
    })),
  };
}

function countStayGuests(guests: StayGuest[]) {
  return {
    total: guests.length,
    adults: guests.filter((guest) => guest.kind === "adult").length,
    children: guests.filter((guest) => guest.kind === "child").length,
  };
}

function stayLabel(when: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  })
    .format(when)
    .replace(",", " ·");
}

function roomSnapshot(room: RoomSeed) {
  const stayGuests = (room.stayGuests || []).map((guest) => ({ ...guest }));
  return {
    room: room.room,
    roomLabel: room.roomLabel,
    roomType: room.roomType || "Standard",
    roomToken: room.roomToken,
    stayId: room.stayId,
    checkInAt: room.checkInAt,
    checkOutAt: room.checkOutAt,
    housekeeping: parseHousekeepingStatus(room.housekeeping) || "ready",
    guestNameMasked: maskGuestName(room.guestName),
    guestEmailMasked: maskEmail(room.guestEmail),
    stayGuests,
    guestCounts: countStayGuests(stayGuests),
  };
}

function normalizeStayGuest(input: StayGuestInput): StayGuest | null {
  const name = (input.name || "").trim();
  const age = Number(input.age);
  const kind = parseStayGuestKind(input.kind);
  if (name.length < 2 || name.length > 80) return null;
  if (!Number.isInteger(age) || age < 0 || age > 120) return null;
  if (!kind) return null;
  if (kind === "child" && age > 17) return null;
  if (kind === "adult" && age < 18) return null;
  return {
    id: `sg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    age,
    kind,
  };
}

/** Desk action: push checkout out by N nights (keeps guest active). */
export function extendRoomStay(slug: string, token: string, nights = 1) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;
  const add = Math.max(1, Math.min(14, Math.floor(nights || 1)));
  const end = new Date(room.checkOutAt);
  if (!Number.isFinite(end.getTime())) return null;
  end.setDate(end.getDate() + add);
  room.checkOutAt = end.toISOString();
  room.checkOut = stayLabel(end);
  return { ...roomSnapshot(room), nightsAdded: add };
}

/**
 * Front desk check-out — end stay now, revoke guest access, keep forever QR.
 * Wi‑Fi password rotates so the next guest gets a fresh key.
 */
export function checkOutRoom(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;

  const end = new Date();
  room.checkOutAt = end.toISOString();
  room.checkOut = stayLabel(end);
  room.stayId = `stay-${room.room}-out-${Date.now().toString(36)}`;
  room.wifiPassword = `Roost${room.room}${Math.floor(1000 + Math.random() * 9000)}`;
  room.guestName = "Vacant";
  room.guestPhone = "9000000000";
  room.guestEmail = `vacant.${room.room}@himalayan-roost.demo`;
  room.stayGuests = [];
  room.housekeeping = housekeepingAfterCheckout();
  room.lastCheckoutAt = end.toISOString();

  return roomSnapshot(room);
}

/** Front desk / owner: Dirty → Cleaning → Ready. */
export function setRoomHousekeeping(slug: string, token: string, statusRaw: unknown) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) {
    return { ok: false as const, error: "Hotel not found." };
  }
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  const status = parseHousekeepingStatus(statusRaw);
  if (!status) {
    return { ok: false as const, error: "Housekeeping must be Dirty, Cleaning, or Ready." };
  }
  room.housekeeping = status;
  return { ok: true as const, room: roomSnapshot(room) };
}

/**
 * Front desk check-in — new guest on forever door QR (token unchanged).
 * Opens an active stay window for `nights` nights from now.
 */
export function checkInRoom(
  slug: string,
  token: string,
  guest: {
    name: string;
    phone: string;
    email: string;
    nights?: number;
    age?: number;
    kind?: string;
    party?: StayGuestInput[];
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;
  if (!canCheckInWithHousekeeping(room.housekeeping)) {
    return null;
  }

  const name = guest.name.trim();
  const phone = guest.phone.replace(/\s/g, "");
  const email = guest.email.trim().toLowerCase();
  const nights = Math.max(1, Math.min(14, Math.floor(guest.nights || 1)));
  if (name.length < 2) return null;
  if (!/^[6-9]\d{9}$/.test(phone)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;

  const primary = normalizeStayGuest({
    name,
    age: guest.age ?? 30,
    kind: guest.kind || "adult",
  });
  if (!primary) return null;

  const party: StayGuest[] = [primary];
  for (const entry of guest.party || []) {
    const next = normalizeStayGuest(entry);
    if (!next) return null;
    if (party.length >= 12) return null;
    party.push(next);
  }

  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + nights);
  end.setHours(11, 0, 0, 0);
  if (end.getTime() <= start.getTime()) {
    end.setTime(start.getTime() + nights * 24 * 60 * 60 * 1000);
  }

  room.guestName = name;
  room.guestPhone = phone;
  room.guestEmail = email;
  room.stayGuests = party;
  room.checkInAt = start.toISOString();
  room.checkOutAt = end.toISOString();
  room.checkIn = stayLabel(start);
  room.checkOut = stayLabel(end);
  room.stayId = `stay-${room.room}-${Date.now().toString(36)}`;
  room.wifiPassword = `Roost${room.room}${Math.floor(1000 + Math.random() * 9000)}`;
  room.folioAdvance = 0;
  room.folioExtras = [];
  room.folioSettledAt = null;
  room.folioSettledMethod = null;
  room.folioBillId = null;
  // keep lastFolioBill from previous stay for reprint
  room.lastCheckInAt = start.toISOString();

  return { ...roomSnapshot(room), nights };
}

export function readRoomFolioFields(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;
  const rate =
    typeof room.nightlyRate === "number" && room.nightlyRate > 0
      ? Math.round(room.nightlyRate)
      : 0;
  return {
    room,
    nightlyRate: rate,
    advance: Math.max(0, Math.round(room.folioAdvance || 0)),
    extras: Array.isArray(room.folioExtras) ? room.folioExtras.map((e) => ({ ...e })) : [],
    settledAt: room.folioSettledAt || null,
    settledMethod: room.folioSettledMethod || null,
    billId: room.folioBillId || null,
    lastBill: room.lastFolioBill || null,
  };
}

export function setRoomNightlyRate(slug: string, token: string, rateRaw: unknown) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const rate = Math.round(Number(rateRaw));
  if (!Number.isFinite(rate) || rate < 500 || rate > 200000) {
    return { ok: false as const, error: "Nightly rate must be ₹500–₹200000." };
  }
  room.nightlyRate = rate;
  return { ok: true as const, room: roomSnapshot(room), nightlyRate: rate };
}

export function setRoomFolioAdvance(slug: string, token: string, amountRaw: unknown) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const amount = Math.round(Number(amountRaw));
  if (!Number.isFinite(amount) || amount < 0 || amount > 500000) {
    return { ok: false as const, error: "Advance must be ₹0–₹500000." };
  }
  room.folioAdvance = amount;
  return { ok: true as const, room: roomSnapshot(room), advance: amount };
}

export function addRoomFolioExtra(
  slug: string,
  token: string,
  input: { label?: string; amount?: number },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const label = (input.label || "").trim();
  const amount = Math.round(Number(input.amount));
  if (label.length < 2 || label.length > 80) {
    return { ok: false as const, error: "Extra label must be 2–80 characters." };
  }
  if (!Number.isFinite(amount) || amount < 1 || amount > 100000) {
    return { ok: false as const, error: "Extra amount must be ₹1–₹100000." };
  }
  if (!Array.isArray(room.folioExtras)) room.folioExtras = [];
  if (room.folioExtras.length >= 20) {
    return { ok: false as const, error: "Extra limit reached (20)." };
  }
  const extra: RoomFolioExtra = {
    id: `fx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    amount,
  };
  room.folioExtras = [...room.folioExtras, extra];
  return { ok: true as const, extra, room: roomSnapshot(room) };
}

export function removeRoomFolioExtra(slug: string, token: string, extraId: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const id = extraId.trim();
  if (!id || !Array.isArray(room.folioExtras)) {
    return { ok: false as const, error: "Extra not found." };
  }
  const next = room.folioExtras.filter((entry) => entry.id !== id);
  if (next.length === room.folioExtras.length) {
    return { ok: false as const, error: "Extra not found." };
  }
  room.folioExtras = next;
  return { ok: true as const, room: roomSnapshot(room) };
}

export function settleRoomFolio(
  slug: string,
  token: string,
  input: { method?: string; bill?: Record<string, unknown> },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const method = String(input.method || "")
    .trim()
    .toLowerCase();
  if (method !== "cash" && method !== "upi" && method !== "card") {
    return { ok: false as const, error: "Choose cash, UPI, or card." };
  }
  const billId = `BILL-${room.room}-${Date.now().toString(36).toUpperCase()}`;
  room.folioSettledAt = new Date().toISOString();
  room.folioSettledMethod = method;
  room.folioBillId = billId;
  if (input.bill && typeof input.bill === "object") {
    room.lastFolioBill = {
      ...input.bill,
      billId,
      settled: true,
      settledAt: room.folioSettledAt,
      settledMethod: method,
      remaining: 0,
      remainingLabel: "₹0",
    };
  }
  return {
    ok: true as const,
    room: roomSnapshot(room),
    billId,
    settledAt: room.folioSettledAt,
    settledMethod: method,
  };
}

export function addStayGuest(slug: string, token: string, input: StayGuestInput) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (!Array.isArray(room.stayGuests)) room.stayGuests = [];
  if (room.stayGuests.length >= 12) {
    return { ok: false as const, error: "Guest limit reached (12)." };
  }
  const guest = normalizeStayGuest(input);
  if (!guest) {
    return {
      ok: false as const,
      error: "Enter name, age, and Adult/Child (child age 0–17).",
    };
  }
  room.stayGuests = [...room.stayGuests, guest];
  return { ok: true as const, guest, room: roomSnapshot(room) };
}

export function updateStayGuest(
  slug: string,
  token: string,
  guestId: string,
  input: StayGuestInput,
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  const index = (room.stayGuests || []).findIndex((entry) => entry.id === guestId.trim());
  if (index < 0) return { ok: false as const, error: "Guest not found." };
  const next = normalizeStayGuest(input);
  if (!next) {
    return {
      ok: false as const,
      error: "Enter name, age, and Adult/Child (child age 0–17).",
    };
  }
  next.id = room.stayGuests[index].id;
  room.stayGuests = room.stayGuests.map((entry, i) => (i === index ? next : entry));
  return { ok: true as const, guest: next, room: roomSnapshot(room) };
}

export function deleteStayGuest(slug: string, token: string, guestId: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  const before = (room.stayGuests || []).length;
  if (before <= 1) {
    return { ok: false as const, error: "Keep at least one guest on the stay." };
  }
  room.stayGuests = (room.stayGuests || []).filter((entry) => entry.id !== guestId.trim());
  if (room.stayGuests.length === before) {
    return { ok: false as const, error: "Guest not found." };
  }
  return { ok: true as const, deleted: true as const, room: roomSnapshot(room) };
}

function randomRoomToken() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "hr";
  for (let i = 0; i < 14; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Point 5 — owner regenerate after QR leak suspicion.
 * Old token stops working; new sticker/link needed (forever-QR reprint).
 * Also rotates Wi‑Fi password for that room.
 */
export function regenerateRoomToken(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;

  const oldToken = room.roomToken;
  let next = randomRoomToken();
  while (found.rooms.some((entry) => entry.roomToken === next)) {
    next = randomRoomToken();
  }
  room.roomToken = next;
  room.wifiPassword = `Roost${room.room}${Math.floor(1000 + Math.random() * 9000)}`;
  room.stayId = `stay-${room.room}-${Date.now().toString(36)}`;

  return {
    slug,
    room: room.room,
    roomLabel: room.roomLabel,
    oldToken,
    newToken: next,
    wifiName: room.wifiName,
    // owner-only: new wifi after regenerate
    wifiPassword: room.wifiPassword,
    stayId: room.stayId,
  };
}

const CATEGORY_IMAGE: Record<RoomServiceCategory, string> = {
  Beverages: img("tea.jpg"),
  Breakfast: img("toast.jpg"),
  Snacks: img("fries.jpg"),
  Chinese: img("noodles.jpg"),
  Salads: img("salad.jpg"),
  Veg: img("mix-veg.jpg"),
  "Roti & Rice": img("rice.jpg"),
  "Non-veg": img("butter-chicken.jpg"),
  Desserts: img("kheer.jpg"),
};

function slugifyMenuId(category: string, name: string) {
  return `${category}-${name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);
}

const ROOM_SERVICE_CATEGORIES: RoomServiceCategory[] = [
  "Beverages",
  "Breakfast",
  "Snacks",
  "Chinese",
  "Salads",
  "Veg",
  "Roti & Rice",
  "Non-veg",
  "Desserts",
];

function isCategory(value: string): value is RoomServiceCategory {
  return (ROOM_SERVICE_CATEGORIES as string[]).includes(value);
}

export function listHotelMenu(slug: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  return {
    slug,
    name: found.name,
    categories: found.serviceCategories,
    items: found.serviceItems.map((entry) => ({
      ...entry,
      serves: entry.serves || "1",
      soldOut: entry.soldOut === true,
    })),
  };
}

export function addHotelMenuItem(
  slug: string,
  input: {
    name?: string;
    category?: string;
    price?: number;
    detail?: string;
    serves?: string;
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const name = input.name?.trim() || "";
  const categoryRaw = input.category?.trim() || "";
  const detail = input.detail?.trim() || "";
  const price = Number(input.price);
  const serves = parseRoomServiceServes(input.serves ?? "1");
  if (name.length < 2 || name.length > 80) return null;
  if (!isCategory(categoryRaw)) return null;
  if (!Number.isFinite(price) || price < 0 || price > 100000) return null;
  if (detail.length > 120) return null;
  if (!serves) return null;

  let id = slugifyMenuId(categoryRaw, name);
  if (!id) return null;
  if (found.serviceItems.some((entry) => entry.id === id)) {
    id = `${id}-${Date.now().toString(36).slice(-4)}`;
  }

  const item: RoomServiceItem = {
    id,
    name,
    category: categoryRaw,
    price: Math.round(price),
    serves,
    image: CATEGORY_IMAGE[categoryRaw],
    soldOut: false,
  };
  if (detail) item.detail = detail;
  found.serviceItems = [...found.serviceItems, item];
  return { ...item, soldOut: false };
}

export function updateHotelMenuItem(
  slug: string,
  itemId: string,
  patch: {
    name?: string;
    category?: string;
    price?: number;
    detail?: string | null;
    serves?: string;
    soldOut?: boolean;
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const index = found.serviceItems.findIndex((entry) => entry.id === itemId.trim());
  if (index < 0) return null;
  const current = found.serviceItems[index];
  const next: RoomServiceItem = { ...current };

  if (typeof patch.name === "string") {
    const name = patch.name.trim();
    if (name.length < 2 || name.length > 80) return null;
    next.name = name;
  }
  if (typeof patch.category === "string") {
    const category = patch.category.trim();
    if (!isCategory(category)) return null;
    next.category = category;
    if (!patch.name && next.image === CATEGORY_IMAGE[current.category]) {
      next.image = CATEGORY_IMAGE[category];
    }
  }
  if (typeof patch.price === "number") {
    if (!Number.isFinite(patch.price) || patch.price < 0 || patch.price > 100000) return null;
    next.price = Math.round(patch.price);
  }
  if (patch.detail === null) {
    delete next.detail;
  } else if (typeof patch.detail === "string") {
    const detail = patch.detail.trim();
    if (detail.length > 120) return null;
    if (detail) next.detail = detail;
    else delete next.detail;
  }
  if (typeof patch.serves === "string") {
    const serves = parseRoomServiceServes(patch.serves);
    if (!serves) return null;
    next.serves = serves;
  }
  if (typeof patch.soldOut === "boolean") next.soldOut = patch.soldOut;

  found.serviceItems = found.serviceItems.map((entry, i) => (i === index ? next : entry));
  return { ...next, soldOut: next.soldOut === true };
}

export function deleteHotelMenuItem(slug: string, itemId: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const id = itemId.trim();
  const before = found.serviceItems.length;
  found.serviceItems = found.serviceItems.filter((entry) => entry.id !== id);
  if (found.serviceItems.length === before) return null;
  return { id, deleted: true as const };
}

function normalizeRoomNumber(raw: string) {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

function vacantStayWindow(room: string) {
  const end = new Date();
  end.setHours(end.getHours() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 1);
  return {
    stayId: `stay-${room}-vacant-${Date.now().toString(36)}`,
    checkIn: stayLabel(start),
    checkOut: stayLabel(end),
    checkInAt: start.toISOString(),
    checkOutAt: end.toISOString(),
  };
}

export function addHotelRoom(
  slug: string,
  input: { room?: string; roomLabel?: string; roomType?: string },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  if (found.rooms.length >= 80) {
    return { ok: false as const, error: "Room limit reached (80)." };
  }

  const roomNo = normalizeRoomNumber(input.room || "");
  if (!/^[A-Z0-9]{1,8}$/.test(roomNo)) {
    return { ok: false as const, error: "Enter a valid room number (letters/numbers, max 8)." };
  }
  if (found.rooms.some((entry) => entry.room.toUpperCase() === roomNo)) {
    return { ok: false as const, error: "That room number already exists." };
  }

  const roomType = parseHotelRoomType(input.roomType || "Standard");
  if (!roomType) return { ok: false as const, error: "Choose a valid room type." };

  let roomLabel = (input.roomLabel || "").trim();
  if (!roomLabel) roomLabel = `Room ${roomNo}`;
  if (roomLabel.length < 2 || roomLabel.length > 40) {
    return { ok: false as const, error: "Room label must be 2–40 characters." };
  }

  let token = randomRoomToken();
  while (found.rooms.some((entry) => entry.roomToken === token)) {
    token = randomRoomToken();
  }

  const room: RoomSeed = {
    roomToken: token,
    ...vacantStayWindow(roomNo),
    wifiName: "Himalayan-Guest",
    wifiPassword: `Roost${roomNo}${Math.floor(1000 + Math.random() * 9000)}`,
    guestName: "Vacant",
    guestPhone: "9000000000",
    guestEmail: `vacant.${roomNo.toLowerCase()}@himalayan-roost.demo`,
    stayGuests: [],
    room: roomNo,
    roomLabel,
    roomType,
    housekeeping: "ready",
  };
  found.rooms = [...found.rooms, room];
  return {
    ok: true as const,
    room: {
      ...roomSnapshot(room),
      wifiName: room.wifiName,
      qrPath: `/${slug}/room?t=${encodeURIComponent(room.roomToken)}`,
    },
  };
}

export function updateHotelRoom(
  slug: string,
  token: string,
  patch: { room?: string; roomLabel?: string; roomType?: string },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const index = found.rooms.findIndex((entry) => entry.roomToken === token.trim());
  if (index < 0) return { ok: false as const, error: "Room not found." };
  const current = found.rooms[index];
  const next: RoomSeed = { ...current };

  if (typeof patch.room === "string") {
    const roomNo = normalizeRoomNumber(patch.room);
    if (!/^[A-Z0-9]{1,8}$/.test(roomNo)) {
      return { ok: false as const, error: "Enter a valid room number (letters/numbers, max 8)." };
    }
    if (found.rooms.some((entry, i) => i !== index && entry.room.toUpperCase() === roomNo)) {
      return { ok: false as const, error: "That room number already exists." };
    }
    next.room = roomNo;
  }
  if (typeof patch.roomLabel === "string") {
    const roomLabel = patch.roomLabel.trim();
    if (roomLabel.length < 2 || roomLabel.length > 40) {
      return { ok: false as const, error: "Room label must be 2–40 characters." };
    }
    next.roomLabel = roomLabel;
  }
  if (typeof patch.roomType === "string") {
    const roomType = parseHotelRoomType(patch.roomType);
    if (!roomType) return { ok: false as const, error: "Choose a valid room type." };
    next.roomType = roomType;
  }

  found.rooms = found.rooms.map((entry, i) => (i === index ? next : entry));
  return {
    ok: true as const,
    room: {
      ...roomSnapshot(next),
      wifiName: next.wifiName,
      qrPath: `/${slug}/room?t=${encodeURIComponent(next.roomToken)}`,
    },
  };
}

export function deleteHotelRoom(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  if (found.rooms.length <= 1) {
    return { ok: false as const, error: "Keep at least one room." };
  }
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };

  const start = Date.parse(room.checkInAt);
  const end = Date.parse(room.checkOutAt);
  const now = Date.now();
  const active =
    Number.isFinite(start) && Number.isFinite(end) && end > start && now >= start && now < end;
  if (active) {
    return { ok: false as const, error: "Check out the guest before deleting this room." };
  }

  found.rooms = found.rooms.filter((entry) => entry.roomToken !== room.roomToken);
  return {
    ok: true as const,
    roomToken: room.roomToken,
    roomLabel: room.roomLabel,
    deleted: true as const,
  };
}
