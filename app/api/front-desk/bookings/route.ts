import { NextResponse } from "next/server";
import { checkInHotelBooking } from "@/lib/hotel-booking-checkin";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { requireFrontDesk } from "@/lib/front-desk-actions";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import { assertStaffCsrf } from "@/lib/staff-auth";
import { assertSameOrigin, readCsrfHeader, sameOriginFailedJson } from "@/lib/staff-guard";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireFrontDesk(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Front desk access required." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: {
    slug?: string;
    id?: string;
    guestName?: string;
    guestPhone?: string;
    guestEmail?: string;
    guestAge?: number;
    guestKind?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const id = String(body.id || "").trim();
  if (!id) return NextResponse.json({ ok: false, error: "Please select a booking and try again." }, { status: 400 });

  const name = String(body.guestName || "").trim();
  const phone = String(body.guestPhone || "").replace(/\s/g, "");
  const email = String(body.guestEmail || "").trim();
  const age = Number(body.guestAge);
  const kind = String(body.guestKind || "").trim().toLowerCase();
  if (name.length < 2 || !/^[6-9]\d{9}$/.test(phone) || !email.includes("@") || !Number.isFinite(age) || age < 0 || age > 120) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid guest name, 10-digit mobile number, email, and age." },
      { status: 400 },
    );
  }
  if (kind !== "adult" && kind !== "child") {
    return NextResponse.json({ ok: false, error: "Choose Adult or Child." }, { status: 400 });
  }

  const result = checkInHotelBooking(slug, id, {
    name,
    phone,
    email,
    age,
    kind,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });

  recordHotelAudit({
    slug,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "booking.check_in",
    summary: `${result.booking.roomLabel}: checked in from booking`,
  });
  return NextResponse.json(
    { ok: true, roomLabel: result.booking.roomLabel },
    { headers: { "Cache-Control": "no-store" } },
  );
}
