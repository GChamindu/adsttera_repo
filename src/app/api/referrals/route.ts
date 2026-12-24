import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getOrCreateReferralCode, getReferralStats, recordReferralVisit } from "@/lib/referrals";

const VISITOR_COOKIE = "pg_visitor_id";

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

  const refParam = request.nextUrl.searchParams.get("ref");
  const visitorHash = getVisitorHash(visitorId, request);

  if (refParam) {
    recordReferralVisit(refParam, visitorHash);
  }

  const code = getOrCreateReferralCode(visitorHash);
  const stats = getReferralStats(code);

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

