import {
  bookingConfirmationEmailTemplate,
  otpEmailTemplate,
} from "@/lib/email-templates";
import { sendUnifiedMail } from "@/lib/mail-transport";

export async function sendHotelOtpEmail(
  to: string,
  code: string,
  purpose: "checkin" | "order",
  hotelName: string,
) {
  const name = hotelName.trim() || "Hotel";
  const subject =
    purpose === "checkin" ? `Your ${name} check-in code` : `Your ${name} order confirmation code`;
  const text = `Your verification code is ${code}. It expires in 10 minutes. Do not share this code.`;
  const html = otpEmailTemplate({
    brand: name,
    kicker: purpose === "checkin" ? "Room Check-in" : "Room Service Order",
    title: purpose === "checkin" ? "Verify your stay check-in" : "Confirm your room-service order",
    intro:
      purpose === "checkin"
        ? `Use this 6-digit code to unlock Wi-Fi, requests, and room service at ${name}.`
        : `Use this 6-digit code to confirm your order charged to your room at ${name}.`,
    code,
    expiresText: "This code expires in 10 minutes.",
  });

  const sent = await sendUnifiedMail({ fromName: name, to, subject, text, html });
  if (!sent.sent) {
    console.log(`[hotel-otp] Mail not configured. OTP for ${to}: ${code}`);
    return { sent: false as const, reason: "missing_gmail_env" as const };
  }
  console.log(`[hotel-otp] Email sent to ${to} via ${sent.provider}`);
  return { sent: true as const };
}

export async function sendHotelBookingEmail(
  to: string,
  hotelName: string,
  text: string,
  details?: {
    guestName: string;
    roomLabel: string;
    checkIn: string;
    checkOut: string;
    checkInTime?: string;
    checkOutTime?: string;
    persons?: number;
    mealPlan?: string;
    advance?: number;
    extraService?: string;
    reception?: string;
  },
) {
  const html = bookingConfirmationEmailTemplate({
    hotelName,
    guestName: details?.guestName || "Guest",
    roomLabel: details?.roomLabel || "",
    checkIn: details?.checkIn || "",
    checkOut: details?.checkOut || "",
    checkInTime: details?.checkInTime,
    checkOutTime: details?.checkOutTime,
    persons: details?.persons,
    mealPlan: details?.mealPlan,
    advance: details?.advance,
    extraService: details?.extraService,
    reception: details?.reception,
    summaryText: text,
  });
  const sent = await sendUnifiedMail({
    fromName: hotelName,
    to,
    subject: `${hotelName} booking confirmation`,
    text,
    html,
  });
  if (!sent.sent) return { sent: false as const, reason: "missing_gmail_env" as const };
  return { sent: true as const };
}

export async function sendHotelBillEmail(input: {
  to: string;
  hotelName: string;
  roomLabel: string;
  billId?: string | null;
  text: string;
  html: string;
  emailHtml?: string;
}) {
  const subject = input.billId
    ? `${input.hotelName} · Bill ${input.billId} · ${input.roomLabel}`
    : `${input.hotelName} · Stay bill · ${input.roomLabel}`;

  const sent = await sendUnifiedMail({
    fromName: input.hotelName,
    to: input.to,
    subject,
    text: input.text,
    html: input.emailHtml || input.html,
  });
  if (!sent.sent) {
    console.log(`[hotel-bill] Mail not configured. Bill preview for ${input.to}:\n${input.text}`);
    return { sent: false as const, reason: "missing_gmail_env" as const };
  }
  console.log(`[hotel-bill] Email sent to ${input.to} via ${sent.provider}`);
  return { sent: true as const };
}
