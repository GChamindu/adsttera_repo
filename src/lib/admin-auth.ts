import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "pg_admin_session";

function getSecret(): string {
  return process.env.ADMIN_PASSWORD || "changeme123";
}

function signToken(value: string): string {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("hex");
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return false;
  return token === signToken("authenticated");
}

export function createAdminCookieValue(): string {
  return signToken("authenticated");
}

export function verifyAdminPassword(password: string): boolean {
  const expected = getSecret();
  if (password.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(password), Buffer.from(expected));
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;

