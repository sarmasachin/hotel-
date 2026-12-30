import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const SCRYPT_KEYLEN = 64;

export function hashStaffPassword(password: string, saltHex = randomBytes(16).toString("hex")) {
  return {
    salt: saltHex,
    hash: scryptSync(password, Buffer.from(saltHex, "hex"), SCRYPT_KEYLEN).toString("hex"),
  };
}

export function staffPasswordMatches(password: string, saltHex: string, hashHex: string) {
  const next = hashStaffPassword(password, saltHex).hash;
  try {
    const left = Buffer.from(next, "hex");
    const right = Buffer.from(hashHex, "hex");
    if (left.length !== right.length || left.length === 0) return false;
    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export function dummyStaffPasswordCheck(password: string) {
  hashStaffPassword(password, randomBytes(16).toString("hex"));
}
