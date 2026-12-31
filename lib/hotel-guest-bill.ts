import {
  formatHotelRupee,
  maskEmail,
  maskGuestName,
  type StayGuest,
} from "@/lib/demo-hotel";
import { readRoomFolioFields } from "@/lib/hotel-folio-ops";
import { getDemoHotel, getHotelSettings } from "@/lib/hotel-store";
import {
  buildBillEmailHtml,
  buildBillHtml,
  buildBillText,
  billFilename,
  type BillGuestContact,
} from "@/lib/hotel-bill-doc";
import { buildHotelBillPdf } from "@/lib/hotel-bill-pdf";
import {
  buildStayFolio,
  parseFolioPayMethod,
  toPublicFolio,
  type StayFolioPublic,
} from "@/lib/hotel-folio";
import { getStayPhase } from "@/lib/hotel-stay";
import { getHotelBillingSettings } from "@/lib/hotel-billing-settings";

export type GuestBillPayload = {
  hotel: {
    slug: string;
    name: string;
    phone: string;
    address: string;
    reception: string;
    gstin: string;
  };
  guest: BillGuestContact & {
    nameMasked: string;
    emailMasked: string;
  };
  party: StayGuest[];
  room: {
    room: string;
    roomLabel: string;
    roomType: string;
    roomToken: string;
    stayId: string;
    housekeeping: string;
    checkInAt: string;
    checkOutAt: string;
  };
  stayPhase: string;
  folio: StayFolioPublic;
  canSend: boolean;
  canDownload: boolean;
  sendBlockedReason: string | null;
  downloadName: string;
};

function isVacantEmail(email: string) {
  return /^vacant\./i.test(email.trim());
}

function guestFromLastBill(lastBill: Record<string, unknown> | null | undefined): BillGuestContact | null {
  if (!lastBill || typeof lastBill !== "object") return null;
  const name = typeof lastBill.guestName === "string" ? lastBill.guestName.trim() : "";
  const email = typeof lastBill.guestEmail === "string" ? lastBill.guestEmail.trim() : "";
  const phone = typeof lastBill.guestPhone === "string" ? lastBill.guestPhone.trim() : "";
  if (!name && !email) return null;
  return { name: name || "Guest", phone, email };
}

function folioFromFields(slug: string, token: string) {
  const fields = readRoomFolioFields(slug, token);
  const hotel = getDemoHotel(slug, token);
  if (!fields || !hotel) return null;
  const live = buildStayFolio(slug, token, {
    nightlyRate: fields.nightlyRate,
    advance: fields.advance,
    discount: fields.discount,
    discountReason: fields.discountReason,
    extras: fields.extras,
    settledAt: fields.settledAt,
    settledMethod: parseFolioPayMethod(fields.settledMethod),
    splitPayments: fields.splitPayments,
    billId: fields.billId,
  });
  if (!live) return null;
  const stayPhase = getStayPhase(hotel);
  const publicFolio = toPublicFolio(live, {
    guestNameMasked: maskGuestName(hotel.guestName),
    guestEmailMasked: maskEmail(hotel.guestEmail),
  });
  const lastBill = fields.lastBill;
  const displayFolio =
    stayPhase !== "active" && lastBill && typeof lastBill === "object"
      ? ({ ...lastBill } as StayFolioPublic)
      : publicFolio;
  return { hotel, fields, stayPhase, folio: displayFolio, live };
}

export function getGuestBillPayload(slug: string, token: string): GuestBillPayload | null {
  const built = folioFromFields(slug, token);
  const settings = getHotelSettings(slug);
  if (!built || !settings) return null;

  const { hotel, stayPhase, folio } = built;
  const lastBill =
    built.fields.lastBill && typeof built.fields.lastBill === "object"
      ? (built.fields.lastBill as Record<string, unknown>)
      : null;
  const saved = guestFromLastBill(lastBill);
  const liveGuest: BillGuestContact = {
    name: hotel.guestName,
    phone: hotel.guestPhone,
    email: hotel.guestEmail,
  };
  const guest = stayPhase === "active" ? liveGuest : saved ? saved : liveGuest;

  const hasBillRecord =
    stayPhase === "active" || Boolean(Array.isArray(folio.lines) && folio.lines.length > 0);
  const emailOk = Boolean(guest.email && guest.email.includes("@") && !isVacantEmail(guest.email));
  let sendBlockedReason: string | null = null;
  if (!hasBillRecord) sendBlockedReason = "No bill on file for this room yet.";
  else if (!emailOk) sendBlockedReason = "Guest email missing or vacant placeholder.";
  else if (!folio.lines?.length) sendBlockedReason = "No bill lines to send.";

  const checkInAt =
    typeof folio.checkInAt === "string" && folio.checkInAt ? folio.checkInAt : hotel.checkInAt;
  const checkOutAt =
    typeof folio.checkOutAt === "string" && folio.checkOutAt ? folio.checkOutAt : hotel.checkOutAt;
  const stayId =
    typeof folio.stayId === "string" && folio.stayId ? folio.stayId : hotel.stayId;

  return {
    hotel: {
      slug: settings.slug,
      name: settings.name,
      phone: settings.phone,
      address: settings.address,
      reception: settings.reception,
      gstin: getHotelBillingSettings(slug)?.gstin || "",
    },
    guest: {
      ...guest,
      nameMasked: maskGuestName(guest.name),
      emailMasked: maskEmail(guest.email),
    },
    party:
      stayPhase === "active" && Array.isArray(hotel.stayGuests)
        ? hotel.stayGuests.map((g) => ({ ...g }))
        : [],
    room: {
      room: hotel.room,
      roomLabel: hotel.roomLabel,
      roomType: (folio.roomType as string) || hotel.roomType || "Standard",
      roomToken: hotel.roomToken,
      stayId,
      housekeeping: hotel.housekeeping || "ready",
      checkInAt,
      checkOutAt,
    },
    stayPhase,
    folio: {
      ...folio,
      grandTotalLabel: folio.grandTotalLabel || formatHotelRupee(Number(folio.grandTotal) || 0),
      remainingLabel: folio.remainingLabel || formatHotelRupee(Number(folio.remaining) || 0),
      advanceLabel: folio.advanceLabel || formatHotelRupee(Number(folio.advance) || 0),
    },
    canSend: !sendBlockedReason,
    canDownload: hasBillRecord,
    sendBlockedReason,
    downloadName: billFilename(folio),
  };
}

export function renderGuestBillDocuments(slug: string, token: string) {
  const payload = getGuestBillPayload(slug, token);
  if (!payload) return null;
  const docInput = {
    hotelName: payload.hotel.name,
    hotelPhone: payload.hotel.phone,
    hotelAddress: payload.hotel.address,
    reception: payload.hotel.reception,
    gstin: payload.hotel.gstin,
    guest: {
      name: payload.guest.name,
      phone: payload.guest.phone,
      email: payload.guest.email,
    },
    folio: payload.folio,
    stayPhase: payload.stayPhase,
  };
  return {
    payload,
    html: buildBillHtml(docInput),
    emailHtml: buildBillEmailHtml(docInput),
    text: buildBillText(docInput),
    pdf: buildHotelBillPdf(docInput),
    filename: payload.downloadName,
  };
}
