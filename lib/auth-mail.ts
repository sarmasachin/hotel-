import nodemailer from "nodemailer";

const MAIL_FROM = "no-reply@qormenu.com";
const MAIL_REPLY_TO = "support@qormenu.com";

function qorMenuMailAuth() {
  const pass = process.env.MAIL_PASS?.trim();
  if (!pass) return null;
  const user = process.env.MAIL_USER?.trim() || MAIL_FROM;
  const host = process.env.MAIL_HOST?.trim() || "smtp.hostinger.com";
  const port = Number(process.env.MAIL_PORT || "465");
  return {
    user,
    pass,
    host,
    port: Number.isFinite(port) && port > 0 ? port : 465,
  };
}

export function qorMenuMailReady() {
  return Boolean(qorMenuMailAuth());
}

export function staffResetMailReady() {
  return qorMenuMailReady();
}

function qorMenuTransport() {
  const auth = qorMenuMailAuth();
  if (!auth) return null;
  return nodemailer.createTransport({
    host: auth.host,
    port: auth.port,
    secure: auth.port === 465,
    auth: { user: auth.user, pass: auth.pass },
  });
}

export async function sendSignupCodeEmail(to: string, code: string, venue: "hotel" | "restaurant") {
  const label = venue === "hotel" ? "hotel" : "restaurant";
  const transporter = qorMenuTransport();
  if (!transporter) {
    return { sent: false as const, reason: "missing_mail_env" as const };
  }
  await transporter.sendMail({
    from: `"QorMenu" <${MAIL_FROM}>`,
    replyTo: MAIL_REPLY_TO,
    to,
    subject: `Your QorMenu ${label} signup OTP`,
    text: `Your QorMenu OTP is ${code}. It expires in 10 minutes. Do not share this OTP. For help, reply to ${MAIL_REPLY_TO}.`,
  });
  console.log(`[signup-otp] OTP email sent to ${to}`);
  return { sent: true as const };
}

export async function sendPasswordResetEmail(to: string, code: string) {
  const transporter = qorMenuTransport();
  if (!transporter) {
    return { sent: false as const, reason: "missing_mail_env" as const };
  }
  await transporter.sendMail({
    from: `"QorMenu" <${MAIL_FROM}>`,
    replyTo: MAIL_REPLY_TO,
    to,
    subject: "Your QorMenu password reset OTP",
    text: `Your QorMenu OTP is ${code}. It expires in 10 minutes. If you did not ask for this, ignore this email. For help, reply to ${MAIL_REPLY_TO}.`,
  });
  console.log(`[password-reset] OTP email sent to ${to}`);
  return { sent: true as const };
}
