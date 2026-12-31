import { randomUUID } from "crypto";
import { contactLeadEmailTemplate } from "@/lib/email-templates";
import { resolveMailConfig, sendUnifiedMail } from "@/lib/mail-transport";
import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

export const CONTACT_VENUES = ["restaurant", "hotel", "both"] as const;
export type ContactVenue = (typeof CONTACT_VENUES)[number];

export type LandingContactInput = {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  venue?: unknown;
  placeName?: unknown;
  message?: unknown;
  companyWebsite?: unknown;
};

export type LandingContactFields = {
  name?: string;
  email?: string;
  phone?: string;
  venue?: string;
  placeName?: string;
  message?: string;
};

type LandingContactRecord = {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  venue: ContactVenue;
  placeName: string;
  message: string;
};

const STORE = "landing-contacts.json";
const MAX_STORED = 300;

function asText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function cleanLine(value: unknown, max: number) {
  return asText(value)
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanMessage(value: unknown) {
  return asText(value)
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 1200);
}

function isVenue(value: string): value is ContactVenue {
  return (CONTACT_VENUES as readonly string[]).includes(value);
}

function emailOk(email: string) {
  return email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function phoneOk(phone: string) {
  if (!phone) return true;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && /^[+0-9()\-\s]{8,20}$/.test(phone);
}

export function isContactHoneypot(input: LandingContactInput) {
  return cleanLine(input.companyWebsite, 120).length > 0;
}

export function validateLandingContact(input: LandingContactInput):
  | { ok: true; value: Omit<LandingContactRecord, "id" | "createdAt"> }
  | { ok: false; error: string; fields: LandingContactFields } {
  const name = cleanLine(input.name, 80);
  const email = cleanLine(input.email, 120).toLowerCase();
  const phone = cleanLine(input.phone, 20);
  const venue = cleanLine(input.venue, 20).toLowerCase();
  const placeName = cleanLine(input.placeName, 80);
  const message = cleanMessage(input.message);
  const fields: LandingContactFields = {};

  if (name.length < 2) fields.name = "Enter your name.";
  if (!emailOk(email)) fields.email = "Enter a valid email, like name@place.com.";
  if (!phoneOk(phone)) fields.phone = "Enter a phone number with 8 to 15 digits, or leave it blank.";
  if (!isVenue(venue)) fields.venue = "Choose restaurant, hotel, or both.";
  if (placeName && placeName.length < 2) fields.placeName = "Enter the place name, or leave it blank.";
  if (message.length < 10) fields.message = "Write at least 10 characters so we know how to help.";

  if (Object.keys(fields).length) {
    return { ok: false, error: "Check the highlighted fields.", fields };
  }

  return {
    ok: true,
    value: {
      name,
      email,
      phone,
      venue: venue as ContactVenue,
      placeName,
      message,
    },
  };
}

function readContacts() {
  const stored = readSharedJson<{ items?: LandingContactRecord[] }>(STORE);
  return Array.isArray(stored?.items) ? stored.items : [];
}

export function saveLandingContact(value: Omit<LandingContactRecord, "id" | "createdAt">) {
  const record: LandingContactRecord = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    ...value,
  };
  const items = [record, ...readContacts()].slice(0, MAX_STORED);
  writeSharedJson(STORE, { items });
  return record;
}

export async function notifyLandingContact(record: LandingContactRecord) {
  const cfg = resolveMailConfig();
  if (!cfg) {
    console.log(`[landing-contact] Saved ${record.id}. Mail is not configured.`);
    return { sent: false as const };
  }

  const venueLabel = record.venue === "both" ? "Restaurant and hotel" : record.venue === "hotel" ? "Hotel" : "Restaurant";
  const text = [
    `Name: ${record.name}`,
    `Email: ${record.email}`,
    `Phone: ${record.phone || "Not given"}`,
    `Place type: ${venueLabel}`,
    `Place name: ${record.placeName || "Not given"}`,
    "",
    record.message,
  ].join("\n");

  const html = contactLeadEmailTemplate({
    name: record.name,
    email: record.email,
    phone: record.phone,
    venueLabel,
    placeName: record.placeName,
    message: record.message,
  });

  const target = process.env.CONTACT_NOTIFY_TO?.trim() || process.env.GMAIL_USER?.trim() || cfg.fromAddress;
  const sent = await sendUnifiedMail({
    fromName: "QorMenu",
    to: target,
    replyTo: record.email,
    subject: `QorMenu contact · ${venueLabel} · ${record.name}`,
    text,
    html,
  });
  if (!sent.sent) return { sent: false as const };
  console.log(`[landing-contact] Email sent for ${record.id} via ${sent.provider}`);
  return { sent: true as const };
}
