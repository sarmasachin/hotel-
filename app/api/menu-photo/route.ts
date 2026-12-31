import { NextResponse } from "next/server";
import { readMenuPhoto } from "@/lib/menu-photo";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug")?.trim() || "";
  const item = url.searchParams.get("item")?.trim() || "";
  const photo = readMenuPhoto(slug, item);
  if (!photo) return NextResponse.json({ ok: false, error: "This photo isn't available right now." }, { status: 404 });
  return new NextResponse(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.type,
      "Cache-Control": "no-store",
    },
  });
}
