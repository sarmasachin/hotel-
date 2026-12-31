import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ownerRoomPayload } from "@/lib/hotel-owner-room-payload";
import { deleteHotelRoomPhoto, saveHotelRoomPhoto } from "@/lib/hotel-room-photo";
import { hotels } from "@/lib/hotel-store";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireHotelOwner(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseHotelOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

function findRoom(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  return found.rooms.find((entry) => entry.roomToken === token.trim()) || null;
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  const form = await request.formData();
  const slug = String(form.get("slug") || auth.session.slug)
    .trim()
    .toLowerCase();
  const token = String(form.get("token") || "").trim();
  const file = form.get("photo");
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const room = findRoom(slug, token);
  if (!room) return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "Please choose a photo to upload." }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const saved = saveHotelRoomPhoto(slug, token, file.type, bytes);
  if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
  return NextResponse.json(
    { ok: true, room: ownerRoomPayload(slug, room) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; token?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const room = findRoom(slug, token);
  if (!room) return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
  deleteHotelRoomPhoto(slug, token);
  return NextResponse.json(
    { ok: true, room: ownerRoomPayload(slug, room) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
