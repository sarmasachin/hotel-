import { sendPasswordResetEmail, staffResetMailReady } from "@/lib/auth-mail";
import { validateForgotEmail, validatePasswordReset } from "@/lib/auth-validate";
import {
  clearPendingPasswordReset,
  newPasswordResetCode,
  savePendingPasswordReset,
  verifyPendingPasswordReset,
} from "@/lib/password-reset";
import {
  destroyStaffSessionsForEmail,
  readStaffCredentialsFile,
  sealStaffPassword,
  writeStaffCredentialsFile,
} from "@/lib/staff-auth";

const GENERIC_SENT = "If that email is registered, an OTP was sent.";

export async function startStaffPasswordReset(emailRaw: string) {
  const checked = validateForgotEmail(emailRaw);
  if (!checked.ok) return checked;

  if (!staffResetMailReady()) {
    return { ok: false as const, error: "Password reset email is not configured on this server." };
  }

  const file = readStaffCredentialsFile();
  if (!file) return { ok: false as const, error: "Staff login is not configured on this server." };

  const account = file.accounts.find((entry) => entry.email === checked.email && !entry.disabled);
  if (!account) {
    return { ok: true as const, message: GENERIC_SENT };
  }

  const code = newPasswordResetCode();
  savePendingPasswordReset(account.email, code);
  try {
    const mail = await sendPasswordResetEmail(account.email, code);
    if (!mail.sent) {
      clearPendingPasswordReset(account.email);
      return { ok: false as const, error: "Could not send the OTP email. Try again later." };
    }
    return { ok: true as const, message: GENERIC_SENT };
  } catch {
    clearPendingPasswordReset(account.email);
    return { ok: false as const, error: "Could not send the OTP email. Try again later." };
  }
}

export function finishStaffPasswordReset(input: {
  email?: string;
  code?: string;
  password?: string;
  confirmPassword?: string;
}) {
  const checked = validatePasswordReset(input);
  if (!checked.ok) return checked;

  const verified = verifyPendingPasswordReset(checked.email, checked.code);
  if (!verified.ok) return verified;

  const file = readStaffCredentialsFile();
  if (!file) return { ok: false as const, error: "Staff login is not configured on this server." };

  const index = file.accounts.findIndex((entry) => entry.email === verified.email && !entry.disabled);
  if (index < 0) return { ok: false as const, error: "No OTP is waiting. Start again." };

  file.accounts[index] = { ...file.accounts[index], ...sealStaffPassword(checked.password) };
  writeStaffCredentialsFile(file);
  destroyStaffSessionsForEmail(verified.email);
  return { ok: true as const };
}
