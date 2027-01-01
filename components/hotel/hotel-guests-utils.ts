import type { HotelGuestProfile } from "@/lib/hotel-guests";

export type GuestFilter = "all" | "active" | "upcoming" | "repeat" | "missing_phone";
export type GuestSort = "stays" | "spend" | "recent" | "name";
export type GuestViewMode = "cards" | "table";

const INR_FORMAT = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatInr(amount: number) {
  return INR_FORMAT.format(Math.max(0, Math.round(amount || 0)));
}

export function guestInitials(name: string) {
  const parts = (name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "G";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_GRADIENTS = [
  "from-[#6d5efc] to-[#4f46e5]",
  "from-[#0ea5e9] to-[#2563eb]",
  "from-[#10b981] to-[#059669]",
  "from-[#8b5cf6] to-[#6d28d9]",
  "from-[#f59e0b] to-[#d97706]",
  "from-[#ec4899] to-[#be185d]",
  "from-[#14b8a6] to-[#0f766e]",
  "from-[#6366f1] to-[#4338ca]",
];

export function guestAvatarGradient(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

export function formatGuestDate(raw?: string) {
  if (!raw) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const ms = dateOnly ? Date.parse(`${raw}T00:00:00Z`) : Date.parse(raw);
  if (!Number.isFinite(ms)) return raw;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: dateOnly ? "UTC" : "Asia/Kolkata",
  }).format(new Date(ms));
}

export function relativeGuestDate(raw?: string) {
  if (!raw) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const ms = dateOnly ? Date.parse(`${raw}T00:00:00+05:30`) : Date.parse(raw);
  if (!Number.isFinite(ms)) return "—";
  const diffDays = Math.round((ms - Date.now()) / (24 * 60 * 60 * 1000));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays === -1) return "Yesterday";
  if (diffDays > 1 && diffDays <= 30) return `In ${diffDays}d`;
  if (diffDays < -1 && diffDays >= -30) return `${Math.abs(diffDays)}d ago`;
  return formatGuestDate(raw);
}

export function formatGuestName(name: string) {
  const clean = (name || "").trim();
  if (!clean) return "Guest";
  if (clean === clean.toLowerCase()) {
    return clean.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return clean;
}

export function matchesGuestFilter(guest: HotelGuestProfile, filter: GuestFilter) {
  if (filter === "active") return guest.activeNow;
  if (filter === "upcoming") return guest.upcomingBookings > 0;
  if (filter === "repeat") return guest.repeat;
  if (filter === "missing_phone") return !guest.phone;
  return true;
}

function stampMs(raw?: string) {
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

export function filterAndSortGuests(
  guests: HotelGuestProfile[],
  query: string,
  filter: GuestFilter,
  sort: GuestSort,
) {
  const needle = query.trim().toLowerCase();
  const filtered = guests.filter((g) => {
    if (!matchesGuestFilter(g, filter)) return false;
    if (!needle) return true;
    const haystack = [g.name, g.phone, g.email, g.lastRoom, ...(g.roomsVisited || [])].join(" ").toLowerCase();
    return haystack.includes(needle);
  });

  return [...filtered].sort((a, b) => {
    if (sort === "spend") {
      return b.totalSpent - a.totalSpent || b.totalStays - a.totalStays || a.name.localeCompare(b.name);
    }
    if (sort === "recent") {
      return stampMs(b.lastVisitAt) - stampMs(a.lastVisitAt) || b.totalStays - a.totalStays;
    }
    if (sort === "name") {
      return a.name.localeCompare(b.name);
    }
    return (
      b.totalStays - a.totalStays ||
      Number(b.activeNow) - Number(a.activeNow) ||
      b.totalSpent - a.totalSpent ||
      stampMs(b.lastVisitAt) - stampMs(a.lastVisitAt)
    );
  });
}

export type WaTemplate = {
  id: string;
  label: string;
  build: (guest: HotelGuestProfile, hotelName: string) => string;
};

export const GUEST_WA_TEMPLATES: WaTemplate[] = [
  {
    id: "rebook",
    label: "Direct rebooking",
    build: (guest, hotelName) =>
      `Hello ${formatGuestName(guest.name)}, warm greetings from ${hotelName || "our hotel"}! We'd love to host you again. Message us directly anytime for the best room rates on your next stay.`,
  },
  {
    id: "welcome",
    label: "Active stay care",
    build: (guest, hotelName) =>
      `Hello ${formatGuestName(guest.name)}, we hope you are enjoying your stay in ${guest.lastRoom || "your room"} at ${hotelName || "our hotel"}! Please reply here anytime if you need room service or assistance.`,
  },
  {
    id: "reminder",
    label: "Arrival reminder",
    build: (guest, hotelName) =>
      `Hello ${formatGuestName(guest.name)}, we are looking forward to welcoming you soon at ${hotelName || "our hotel"} (${guest.lastRoom || "reserved room"}). Please share your expected arrival time so we can keep everything ready!`,
  },
  {
    id: "feedback",
    label: "Thank you",
    build: (guest, hotelName) =>
      `Hello ${formatGuestName(guest.name)}, thank you for staying with ${hotelName || "our hotel"}! We hope you had a comfortable visit. We'd truly appreciate your feedback and look forward to hosting you again.`,
  },
];

function csvCell(value: string | number | boolean | null | undefined) {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportGuestsCsv(guests: HotelGuestProfile[], hotelName: string) {
  const header = [
    "Name",
    "Phone",
    "Email",
    "Status",
    "Stays",
    "Nights",
    "Upcoming Bookings",
    "Total Spent (INR)",
    "Last Room",
    "Last Visit",
    "Preferred Source",
  ];
  const rows = guests.map((g) => {
    const status = g.activeNow ? "Staying now" : g.upcomingBookings > 0 ? "Upcoming" : g.repeat ? "Repeat guest" : "Past guest";
    return [
      g.name,
      g.phone,
      g.email,
      status,
      g.totalStays,
      g.totalNights || 0,
      g.upcomingBookings,
      g.totalSpent,
      g.lastRoom,
      formatGuestDate(g.lastVisitAt),
      g.preferredSource || "",
    ].map(csvCell).join(",");
  });
  const csv = `\uFEFF${header.map(csvCell).join(",")}\r\n${rows.join("\r\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const slug = (hotelName || "hotel").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "hotel";
  const stamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug}-guests-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
