import { resolve4, resolveMx } from "dns/promises";

function emailDomain(email: string) {
  const at = email.lastIndexOf("@");
  return at >= 0 ? email.slice(at + 1).trim().toLowerCase() : "";
}

function dnsMissing(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  return code === "ENOTFOUND" || code === "ENODATA" || code === "ESERVFAIL";
}

export async function emailDomainAcceptsMail(emailRaw: string) {
  const domain = emailDomain(emailRaw.trim().toLowerCase());
  if (!domain) return false;
  try {
    const mx = await resolveMx(domain);
    if (mx.some((row) => row.exchange)) return true;
  } catch (error) {
    if (!dnsMissing(error)) return true;
  }
  try {
    const records = await resolve4(domain);
    return records.length > 0;
  } catch (error) {
    return !dnsMissing(error);
  }
}
