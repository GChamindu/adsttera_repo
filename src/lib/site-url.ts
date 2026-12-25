import { headers } from "next/headers";

export const DEFAULT_SITE_URL = "https://sex.katta.lk";

function isLocalHost(host: string): boolean {
  return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(host.trim());
}

export async function getSiteBaseUrl(): Promise<URL> {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL);
  }

  try {
    const h = await headers();
    const rawHost = h.get("x-forwarded-host") || h.get("host");
    const host = rawHost?.split(",")[0]?.trim();
    if (host && !isLocalHost(host)) {
      const rawProto = h.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const proto = rawProto || "https";
      return new URL(`${proto}://${host}`);
    }
  } catch {
    // fallback during static build
  }

  const fallback =
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : DEFAULT_SITE_URL;
  return new URL(fallback);
}
