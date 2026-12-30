import nodemailer from "nodemailer";

function gmailAuth() {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (!user || !pass) return null;
  return { user, pass };
}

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

  const auth = gmailAuth();
  if (!auth) {
    console.log(`[hotel-otp] Gmail not configured. OTP for ${to}: ${code}`);
    return { sent: false as const, reason: "missing_gmail_env" as const };
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth,
  });

  await transporter.sendMail({
    from: `"${name}" <${auth.user}>`,
    to,
    subject,
    text,
  });

  console.log(`[hotel-otp] Email sent to ${to}`);
  return { sent: true as const };
}

export async function sendHotelBookingEmail(to: string, hotelName: string, text: string) {
  const auth = gmailAuth();
  if (!auth) return { sent: false as const, reason: "missing_gmail_env" as const };
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth,
  });
  await transporter.sendMail({
    from: `"${hotelName}" <${auth.user}>`,
    to,
    subject: `${hotelName} booking confirmation`,
    text,
  });
  return { sent: true as const };
}

export async function sendHotelBillEmail(input: {
  to: string;
  hotelName: string;
  roomLabel: string;
  billId?: string | null;
  text: string;
  html: string;
}) {
  const subject = input.billId
    ? `${input.hotelName} · Bill ${input.billId} · ${input.roomLabel}`
    : `${input.hotelName} · Stay bill · ${input.roomLabel}`;

  const auth = gmailAuth();
  if (!auth) {
    console.log(`[hotel-bill] Gmail not configured. Bill preview for ${input.to}:\n${input.text}`);
    return { sent: false as const, reason: "missing_gmail_env" as const };
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth,
  });

  await transporter.sendMail({
    from: `"${input.hotelName}" <${auth.user}>`,
    to: input.to,
    subject,
    text: input.text,
    html: input.html,
  });

  console.log(`[hotel-bill] Email sent to ${input.to}`);
  return { sent: true as const };
}
