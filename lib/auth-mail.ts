import { otpEmailTemplate, welcomeEmailTemplate } from "@/lib/email-templates";
import { mailReady, QORMENU_REPLY_TO, sendUnifiedMail } from "@/lib/mail-transport";

export function qorMenuMailReady() {
  return mailReady();
}

export function staffResetMailReady() {
  return mailReady();
}

export async function sendSignupCodeEmail(to: string, code: string, venue: "hotel" | "restaurant") {
  const label = venue === "hotel" ? "hotel" : "restaurant";
  const text = `Your QorMenu ${label} signup verification code is ${code}. It expires in 10 minutes. Do not share this code. For help, reply to ${QORMENU_REPLY_TO}.`;
  const html = otpEmailTemplate({
    kicker: venue === "hotel" ? "Hotel OS · Signup" : "Restaurant OS · Signup",
    title: `Verify your ${label} email`,
    intro: `Enter this 6-digit code to finish creating your QorMenu ${label} owner account.`,
    code,
    expiresText: "This code expires in 10 minutes.",
    note: "If you did not try to sign up for QorMenu, you can safely ignore this email.",
  });

  const sent = await sendUnifiedMail({
    fromName: "QorMenu",
    replyTo: QORMENU_REPLY_TO,
    to,
    subject: `Your QorMenu ${label} signup OTP`,
    text,
    html,
  });
  if (!sent.sent) return { sent: false as const, reason: "missing_mail_env" as const };
  console.log(`[signup-otp] Email sent to ${to} via ${sent.provider}`);
  return { sent: true as const };
}

export async function sendPasswordResetEmail(to: string, code: string) {
  const text = `Your QorMenu password reset code is ${code}. It expires in 10 minutes. If you did not ask for this, ignore this email. For help, reply to ${QORMENU_REPLY_TO}.`;
  const html = otpEmailTemplate({
    kicker: "Account Security",
    title: "Reset your password",
    intro: "We received a request to reset your QorMenu password. Enter this 6-digit code to choose a new password.",
    code,
    expiresText: "This code expires in 10 minutes.",
    note: "If you did not request a password reset, ignore this email — your password stays unchanged.",
  });

  const sent = await sendUnifiedMail({
    fromName: "QorMenu",
    replyTo: QORMENU_REPLY_TO,
    to,
    subject: "Your QorMenu password reset OTP",
    text,
    html,
  });
  if (!sent.sent) return { sent: false as const, reason: "missing_mail_env" as const };
  console.log(`[password-reset] Email sent to ${to} via ${sent.provider}`);
  return { sent: true as const };
}

export async function sendWelcomeEmail(input: {
  to: string;
  ownerName: string;
  venueName: string;
  venueType: "hotel" | "restaurant";
  slug: string;
}) {
  const loginUrl =
    input.venueType === "hotel"
      ? `https://qormenu.com/login?next=${encodeURIComponent(`/hotel-owner?slug=${input.slug}`)}`
      : `https://qormenu.com/login?next=${encodeURIComponent(`/owner?slug=${input.slug}`)}`;
  const text = [
    `Welcome to QorMenu, ${input.ownerName || "Owner"}!`,
    "",
    `Your ${input.venueType} workspace "${input.venueName}" (${input.slug}) is verified and ready.`,
    `Sign in here: ${loginUrl}`,
    "",
    `Need help? Reply to ${QORMENU_REPLY_TO}.`,
  ].join("\n");
  const html = welcomeEmailTemplate({
    ownerName: input.ownerName,
    venueName: input.venueName,
    venueType: input.venueType,
    slug: input.slug,
    loginUrl,
  });

  const sent = await sendUnifiedMail({
    fromName: "QorMenu",
    replyTo: QORMENU_REPLY_TO,
    to: input.to,
    subject: `Welcome to QorMenu — ${input.venueName} is live!`,
    text,
    html,
  });
  if (!sent.sent) return { sent: false as const, reason: "missing_mail_env" as const };
  console.log(`[welcome] Email sent to ${input.to} via ${sent.provider}`);
  return { sent: true as const };
}
