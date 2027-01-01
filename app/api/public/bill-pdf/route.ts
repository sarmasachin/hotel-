import { NextResponse } from "next/server";
import { verifyBillPdfShareParams } from "@/lib/hotel-bill-link";
import { findHotelBillById } from "@/lib/hotel-bill-history";
import { renderArchivedBillDocuments } from "@/lib/hotel-bill-send";
import { renderGuestBillDocuments } from "@/lib/hotel-guest-bill";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const p = url.searchParams.get("p");
  const s = url.searchParams.get("s");
  const payload = verifyBillPdfShareParams(p, s);
  if (!payload) {
    return NextResponse.json(
      { ok: false, error: "This bill link is invalid or has expired." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let pdf: { filename: string; content: Buffer } | null = null;
  if (payload.billId) {
    const record = findHotelBillById(payload.slug, payload.billId);
    if (record) {
      pdf = renderArchivedBillDocuments(payload.slug, record).pdf;
    }
  }
  if (!pdf && payload.token) {
    const docs = renderGuestBillDocuments(payload.slug, payload.token);
    if (docs?.payload.canDownload) {
      pdf = docs.pdf;
    }
  }
  if (!pdf) {
    return NextResponse.json(
      { ok: false, error: "This invoice could not be found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const safeName = pdf.filename.replace(/["\\\r\n]/g, "_");
  return new NextResponse(new Uint8Array(pdf.content), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
