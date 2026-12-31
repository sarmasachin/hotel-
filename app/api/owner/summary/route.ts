import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { buildOwnerReport } from "@/lib/owner-reports";
import { getOwnerSettings } from "@/lib/owner-settings";
import {
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseOwner,
} from "@/lib/staff-auth";
import { staffClientMeta } from "@/lib/staff-guard";

async function requireOwner(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export async function GET(request: Request) {
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  const report = buildOwnerReport(slug, url.searchParams.get("from"), url.searchParams.get("to"));
  return NextResponse.json(
    {
      ok: true,
      restaurant: {
        slug,
        name: restaurant.name,
        upiId: restaurant.upiId,
        open: restaurant.open,
        gstPercent: restaurant.gstPercent,
        gstin: restaurant.gstin,
        openTime: getOwnerSettings(slug).openTime || "",
        closeTime: getOwnerSettings(slug).closeTime || "",
      },
      staff: {
        name: auth.session.name,
        role: auth.session.role,
        email: auth.session.email,
      },
      report,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
