export type LandingSessionUser = {
  email: string;
  name: string;
  role: "kitchen" | "reception" | "waiter" | "owner" | "housekeeping";
  slug: string;
  venue?: "restaurant" | "hotel";
};

type LandingSessionCache = { user: LandingSessionUser | null };

let cache: LandingSessionCache | undefined;
let pending: Promise<LandingSessionUser | null> | null;
let requestId = 0;

export function peekLandingSession() {
  return cache;
}

export function hasStaffSessionHint() {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((part) => part.startsWith("rqm_staff_csrf="));
}

export function syncSignedInClass(signedIn = Boolean(cache?.user) || hasStaffSessionHint()) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("rqm-staff-in", signedIn);
}

export function setLandingSession(user: LandingSessionUser | null) {
  cache = { user };
  syncSignedInClass(Boolean(user) || hasStaffSessionHint());
}

export function loadLandingSession(force = false) {
  if (!force && pending) return pending;
  const id = ++requestId;
  pending = fetch("/api/staff/session", { credentials: "same-origin", cache: "no-store" })
    .then(async (response) => {
      const data = (await response.json()) as { ok?: boolean; user?: LandingSessionUser | null };
      const user =
        response.ok && data.ok && data.user?.slug && data.user.role && data.user.email ? data.user : null;
      if (id === requestId) {
        cache = { user };
        syncSignedInClass(Boolean(user));
      }
      return user;
    })
    .catch(() => {
      if (id === requestId) {
        cache = { user: null };
        syncSignedInClass(false);
      }
      return null;
    })
    .finally(() => {
      if (id === requestId) pending = null;
    });
  return pending;
}
