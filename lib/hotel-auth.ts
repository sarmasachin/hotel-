function unlockKey(slug: string, token: string, stayId: string) {
  return `rqm-hotel-unlock:${slug}:${token}:${stayId}`;
}

export function getHotelUnlock(slug: string, token: string, stayId: string) {
  if (typeof window === "undefined") return "";
  return sessionStorage.getItem(unlockKey(slug, token, stayId)) || "";
}

export function setHotelUnlock(slug: string, token: string, stayId: string, sessionId: string) {
  sessionStorage.setItem(unlockKey(slug, token, stayId), sessionId);
}

export function clearHotelUnlock(slug: string, token: string, stayId: string) {
  sessionStorage.removeItem(unlockKey(slug, token, stayId));
}
