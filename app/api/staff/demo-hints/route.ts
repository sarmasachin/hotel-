import { NextResponse } from "next/server";
import { existsSync, readFileSync } from "fs";
import path from "path";
import { staffAuthReady } from "@/lib/staff-auth";
import { ensureDefaultHotelStaff } from "@/lib/hotel-staff-admin";

/**
 * TEMP local helper — shows staff id/password on the login page.
 * Remove this route later. Blocked in production.
 */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ ok: false, accounts: [] }, { status: 404 });
  }

  // Ensures credential migration (venue + hotel owner) runs before reading the file.
  staffAuthReady();
  ensureDefaultHotelStaff();

  const filePath = path.join(process.cwd(), ".data", "staff-credentials.json");
  if (!existsSync(filePath)) {
    return NextResponse.json({ ok: false, accounts: [], error: "No local credentials file yet." }, { status: 404 });
  }

  try {
    const raw = JSON.parse(readFileSync(filePath, "utf8")) as {
      accounts?: Array<{
        email?: string;
        password?: string;
        role?: string;
        name?: string;
        venue?: string;
        slug?: string;
        disabled?: boolean;
      }>;
    };
    const accounts = (raw.accounts || [])
      .filter((entry) => entry.email && entry.password && entry.role && entry.disabled !== true)
      .map((entry) => ({
        email: String(entry.email),
        password: String(entry.password),
        role: String(entry.role),
        name: String(entry.name || entry.role),
        venue: entry.venue === "hotel" ? "hotel" : "restaurant",
        slug: String(entry.slug || ""),
      }));
    return NextResponse.json(
      { ok: true, temporary: true, accounts },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ ok: false, accounts: [] }, { status: 500 });
  }
}
