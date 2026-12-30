import { NextResponse } from "next/server";

/** Local password hints are closed. Credentials store hashes only. */
export async function GET() {
  return NextResponse.json({ ok: false, accounts: [] }, { status: 404 });
}
