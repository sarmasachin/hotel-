import { staffSessionCanOpenHotel } from "@/lib/hotel-staff-client";
import { loginHref, staffHomePath } from "@/lib/paths";

export type StaffAccessRole = "kitchen" | "reception" | "waiter" | "owner" | "housekeeping";
export type StaffAccessVenue = "restaurant" | "hotel";
export type StaffBoard =
  | "kitchen"
  | "reception"
  | "waiter"
  | "owner"
  | "hotel-owner"
  | "front-desk"
  | "room-service"
  | "housekeeping";

export type StaffAccessUser = {
  role?: string | null;
  slug?: string | null;
  venue?: string | null;
  hotelSlugs?: string[];
};

const VALID_ROLES = new Set<string>(["kitchen", "reception", "waiter", "owner", "housekeeping"]);

function isStaffRole(role?: string | null): role is StaffAccessRole {
  return Boolean(role && VALID_ROLES.has(role));
}

function normalizeVenue(venue?: string | null): StaffAccessVenue {
  return venue === "hotel" ? "hotel" : "restaurant";
}

function isHotelBoard(board: StaffBoard) {
  return (
    board === "hotel-owner" ||
    board === "front-desk" ||
    board === "room-service" ||
    board === "housekeeping"
  );
}

export function isHotelBoardPath(pathname: string) {
  return (
    pathname === "/hotel-owner" ||
    pathname.startsWith("/hotel-owner/") ||
    pathname === "/front-desk" ||
    pathname.startsWith("/front-desk/") ||
    pathname === "/room-service" ||
    pathname.startsWith("/room-service/") ||
    pathname === "/housekeeping" ||
    pathname.startsWith("/housekeeping/")
  );
}

export function boardFromPathname(pathname: string): StaffBoard | null {
  if (pathname === "/kitchen" || pathname.startsWith("/kitchen/")) return "kitchen";
  if (pathname === "/reception" || pathname.startsWith("/reception/")) return "reception";
  if (pathname === "/waiter" || pathname.startsWith("/waiter/")) return "waiter";
  if (pathname === "/owner" || pathname.startsWith("/owner/")) return "owner";
  if (pathname === "/hotel-owner" || pathname.startsWith("/hotel-owner/")) return "hotel-owner";
  if (pathname === "/front-desk" || pathname.startsWith("/front-desk/")) return "front-desk";
  if (pathname === "/room-service" || pathname.startsWith("/room-service/")) return "room-service";
  if (pathname === "/housekeeping" || pathname.startsWith("/housekeeping/")) return "housekeeping";
  return null;
}

export function boardRoleAllowed(board: StaffBoard, user: StaffAccessUser | null | undefined) {
  if (!user || !isStaffRole(user.role)) return false;
  const venue = normalizeVenue(user.venue);
  const role = user.role;
  if (board === "kitchen") {
    return venue === "restaurant" && (role === "kitchen" || role === "owner" || role === "reception");
  }
  if (board === "reception") {
    return venue === "restaurant" && (role === "reception" || role === "owner");
  }
  if (board === "waiter") {
    return venue === "restaurant" && (role === "waiter" || role === "owner");
  }
  if (board === "owner") {
    return venue === "restaurant" && role === "owner";
  }
  if (board === "hotel-owner") {
    return venue === "hotel" && role === "owner";
  }
  if (board === "front-desk") {
    return venue === "hotel" && (role === "reception" || role === "owner");
  }
  if (board === "room-service") {
    return venue === "hotel" && (role === "kitchen" || role === "owner" || role === "reception");
  }
  return venue === "hotel" && (role === "housekeeping" || role === "owner");
}

export function staffCanOpenBoardSlug(
  board: StaffBoard,
  user: StaffAccessUser | null | undefined,
  slug: string,
) {
  if (!boardRoleAllowed(board, user) || !user?.slug) return false;
  const target = slug.trim().toLowerCase();
  if (!target) return false;
  if (isHotelBoard(board)) {
    return staffSessionCanOpenHotel({ slug: user.slug, hotelSlugs: user.hotelSlugs }, target);
  }
  return user.slug.trim().toLowerCase() === target;
}

export function staffHomeForUser(user: StaffAccessUser | null | undefined) {
  if (!user || !isStaffRole(user.role) || !user.slug) return loginHref();
  return staffHomePath(user.role, user.slug, normalizeVenue(user.venue));
}

export function safeStaffNextPath(raw: string | null | undefined, user: StaffAccessUser) {
  const fallback = staffHomeForUser(user);
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || /[\r\n\\]/.test(trimmed)) {
    return fallback;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed, "http://local");
  } catch {
    return fallback;
  }
  if (parsed.origin !== "http://local") return fallback;
  const board = boardFromPathname(parsed.pathname);
  if (!board || !boardRoleAllowed(board, user)) return fallback;
  const slugParam = parsed.searchParams.get("slug");
  if (slugParam && !staffCanOpenBoardSlug(board, user, slugParam)) return fallback;
  return `${parsed.pathname}${parsed.search}`;
}
