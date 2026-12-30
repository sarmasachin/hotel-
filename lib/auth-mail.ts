import nodemailer from "nodemailer";

function gmailAuth() {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (!user || !pass) return null;
  return { user, pass };
}

export async function sendSignupCodeEmail(to: string, code: string, venue: "hotel" | "restaurant") {
  const label = venue === "hotel" ? "hotel" : "restaurant";
  const auth = gmailAuth();
  if (!auth) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[signup-code] Gmail not configured. Code for ${to}: ${code}`);
    }
    return { sent: false as const, reason: "missing_gmail_env" as const };
  }
  const transporter = nodemailer.createTransport({ service: "gmail", auth });
  await transporter.sendMail({
    from: `"QorMenu" <${auth.user}>`,
    to,
    subject: `Your QorMenu ${label} signup code`,
    text: `Your verification code is ${code}. It expires in 10 minutes. Do not share this code.`,
  });
  return { sent: true as const };
}
