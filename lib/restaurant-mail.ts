import nodemailer from "nodemailer";

function gmailAuth() {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (!user || !pass) return null;
  return { user, pass };
}

export async function sendRestaurantBillEmail(input: {
  to: string;
  restaurantName: string;
  tableLabel: string;
  billId?: string | null;
  text: string;
}) {
  const subject = input.billId
    ? `${input.restaurantName} · Bill ${input.billId} · ${input.tableLabel}`
    : `${input.restaurantName} · Bill · ${input.tableLabel}`;
  const auth = gmailAuth();
  if (!auth) {
    return { sent: false as const, reason: "missing_gmail_env" as const };
  }
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth,
  });
  await transporter.sendMail({
    from: `"${input.restaurantName}" <${auth.user}>`,
    to: input.to,
    subject,
    text: input.text,
  });
  return { sent: true as const };
}
