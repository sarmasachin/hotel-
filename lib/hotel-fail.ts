/** Point 4 — guess fail closed: same empty answer, no hints */

export const ROOM_NOT_FOUND = "Room not found.";

export function roomNotFoundJson() {
  return Response.json({ ok: false, error: ROOM_NOT_FOUND }, { status: 404 });
}

export function badRequestJson() {
  return Response.json(
    { ok: false, error: "Something looked incomplete. Please check your details and try again." },
    { status: 400 },
  );
}

/** Valid room URL, but unlock/session not allowed — no extra room hints */
export function unlockDeniedJson() {
  return Response.json(
    { ok: false, error: "Unlock expired. Verify check-in again." },
    { status: 401 },
  );
}
