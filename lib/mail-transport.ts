import nodemailer from "nodemailer";

export const QORMENU_FROM = "no-reply@qormenu.com";
export const QORMENU_REPLY_TO = "support@qormenu.com";

type ResolvedMailConfig = {
  provider: "smtp" | "gmail";
  host?: string;
  port?: number;
  secure?: boolean;
  user: string;
  pass: string;
  fromAddress: string;
};

export function resolveMailConfig(): ResolvedMailConfig | null {
  const smtpPass = process.env.MAIL_PASS?.trim();
  if (smtpPass) {
    const user = process.env.MAIL_USER?.trim() || QORMENU_FROM;
    const host = process.env.MAIL_HOST?.trim() || "smtp.hostinger.com";
    const portRaw = Number(process.env.MAIL_PORT || "465");
    const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 465;
    return {
      provider: "smtp",
      host,
      port,
      secure: port === 465,
      user,
      pass: smtpPass,
      fromAddress: user,
    };
  }
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (gmailUser && gmailPass) {
    return {
      provider: "gmail",
      user: gmailUser,
      pass: gmailPass,
      fromAddress: gmailUser,
    };
  }
  return null;
}

export function mailReady() {
  return Boolean(resolveMailConfig());
}

export type MailAttachment = {
  filename: string;
  content: Buffer | string;
  contentType?: string;
};

export async function sendUnifiedMail(input: {
  fromName?: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  attachments?: MailAttachment[];
}) {
  const cfg = resolveMailConfig();
  if (!cfg) {
    return { sent: false as const, reason: "missing_mail_env" as const };
  }
  const transporter =
    cfg.provider === "gmail"
      ? nodemailer.createTransport({
          service: "gmail",
          auth: { user: cfg.user, pass: cfg.pass },
        })
      : nodemailer.createTransport({
          host: cfg.host,
          port: cfg.port,
          secure: cfg.secure,
          auth: { user: cfg.user, pass: cfg.pass },
        });
  const displayName = (input.fromName || "QorMenu").replace(/["\r\n]/g, "").trim() || "QorMenu";
  await transporter.sendMail({
    from: `"${displayName}" <${cfg.fromAddress}>`,
    replyTo: input.replyTo || QORMENU_REPLY_TO,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
    attachments: input.attachments,
  });
  return { sent: true as const, provider: cfg.provider, fromAddress: cfg.fromAddress };
}
