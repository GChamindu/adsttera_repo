import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  getOrCreateReferralCode,
  getReferralStats,
  recordReferralVisit,
  recordShareUnlock,
} from "@/lib/referrals";

const VISITOR_COOKIE = "pg_visitor_id";
const SHARE_BATCHES_COOKIE = "pg_share_batches";

function getVisitorHash(visitorId: string, request: NextRequest): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return crypto.createHash("sha256").update(`${visitorId}:${ip}`).digest("hex").slice(0, 24);
}

export async function GET(request: NextRequest) {
  const jar = await cookies();
  let visitorId = jar.get(VISITOR_COOKIE)?.value;
  let isNew = false;

  if (!visitorId) {
    visitorId = crypto.randomBytes(12).toString("hex");
    isNew = true;
  }

  const cookieBatches = Math.max(0, Number(jar.get(SHARE_BATCHES_COOKIE)?.value || 0));
  const refParam = request.nextUrl.searchParams.get("ref");
  const visitorHash = getVisitorHash(visitorId, request);

  if (refParam) {
    recordReferralVisit(refParam, visitorHash);
  }

  const code = getOrCreateReferralCode(visitorHash);
  const stats = getReferralStats(code, cookieBatches);

  const response = NextResponse.json(stats);
  if (isNew) {
    response.cookies.set(VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });
  }
  return response;
}

export async function POST(request: NextRequest) {
  const jar = await cookies();
  let visitorId = jar.get(VISITOR_COOKIE)?.value;
  let isNew = false;

  if (!visitorId) {
    visitorId = crypto.randomBytes(12).toString("hex");
    isNew = true;
  }

  const visitorHash = getVisitorHash(visitorId, request);
  const code = getOrCreateReferralCode(visitorHash);
  const prevCookieBatches = Math.max(0, Number(jar.get(SHARE_BATCHES_COOKIE)?.value || 0));
  const diskBatches = recordShareUnlock(code);
  const nextBatches = Math.max(prevCookieBatches + 1, diskBatches);

  const stats = getReferralStats(code, nextBatches);
  const response = NextResponse.json({ ...stats, unlocked: true });

  response.cookies.set(SHARE_BATCHES_COOKIE, String(nextBatches), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });

  if (isNew) {
    response.cookies.set(VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });
  }

  return response;
}
