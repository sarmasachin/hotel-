import { badRequestJson } from "@/lib/hotel-fail";
import { expireUnlockSession, readUnlockSession } from "@/lib/hotel-unlock";

/** Point 4 demo/test: expire an unlock session. Returns no room data. */
export async function POST(request: Request) {
  let body: { unlockSession?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }

  const id = body.unlockSession?.trim() || "";
  if (!id) return badRequestJson();

  const before = readUnlockSession(id);
  if (!before) {
    return Response.json({ ok: false, error: "Unlock expired. Verify check-in again." }, { status: 401 });
  }

  expireUnlockSession(id);
  return Response.json({ ok: true });
}
