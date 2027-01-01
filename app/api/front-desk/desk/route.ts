import { NextResponse } from "next/server";
import { buildHotelOwnerDesk } from "@/lib/hotel-owner-desk";
import { requireFrontDesk } from "@/lib/front-desk-actions";
import { buildFrontDeskStats } from "@/lib/front-desk-stats";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";

export async function GET(request: Request) {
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

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }

  const desk = buildHotelOwnerDesk(slug);
  if (!desk) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  return NextResponse.json(
    {
      ok: true,
      today: desk.today,
      arrivals: desk.arrivals.map((arrival) => ({
        bookingId: arrival.bookingId,
        roomToken: arrival.roomToken,
        roomLabel: arrival.roomLabel,
        guestName: arrival.guestName,
        guestPhone: arrival.guestPhone,
        guestEmail: arrival.guestEmail,
        checkIn: arrival.checkIn,
        checkOut: arrival.checkOut,
        persons: arrival.persons,
        bookingSource: arrival.bookingSource,
        agentName: arrival.agentName,
        manualRate: arrival.manualRate,
        housekeeping: arrival.housekeeping,
        canCheckIn: arrival.canCheckIn,
        blockReason: arrival.blockReason,
      })),
      departures: desk.departures,
      stats: buildFrontDeskStats(slug),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
