import crypto from "node:crypto";
import { getSettings } from "./media-registry";
import { readDataJson, writeDataJson } from "./safe-storage";
import type { ReferralStats } from "./types";

interface ReferralRecord {
  code: string;
  ownerVisitorId: string;
  visitors: string[]; // unique visitor hashes to prevent self-referrals & repeat visits
  shareBonusBatches?: number;
  createdAt: string;
}

function readReferrals(): Record<string, ReferralRecord> {
  return readDataJson<Record<string, ReferralRecord>>("referrals.json", {});
}

function writeReferrals(data: Record<string, ReferralRecord>): void {
  writeDataJson("referrals.json", data);
}

export function getOrCreateReferralCode(visitorId: string): string {
  const store = readReferrals();
  for (const record of Object.values(store)) {
    if (record.ownerVisitorId === visitorId) {
      return record.code;
    }
  }
  const code = crypto.randomBytes(4).toString("hex");
  store[code] = {
    code,
    ownerVisitorId: visitorId,
    visitors: [],
    createdAt: new Date().toISOString(),
  };
  writeReferrals(store);
  return code;
}

export function recordReferralVisit(code: string, visitorHash: string): boolean {
  const cleanCode = code.trim().toLowerCase();
  if (!cleanCode) return false;

  const store = readReferrals();
  const record = store[cleanCode];
  if (!record) return false;

  // Prevent self-referral and duplicate counts from the same visitor
  if (record.ownerVisitorId === visitorHash || record.visitors.includes(visitorHash)) {
    return false;
  }

  record.visitors.push(visitorHash);
  writeReferrals(store);
  return true;
}

export function recordShareUnlock(code: string): number {
  const cleanCode = code.trim().toLowerCase();
  if (!cleanCode) return 0;

  const store = readReferrals();
  const record = store[cleanCode];
  if (!record) return 1;

  record.shareBonusBatches = (record.shareBonusBatches ?? 0) + 1;
  writeReferrals(store);
  return record.shareBonusBatches;
}

export function getReferralStats(code: string, cookieShareBatches = 0): ReferralStats {
  const settings = getSettings();
  const store = readReferrals();
  const record = store[code];
  const visits = record?.visitors.length ?? 0;
  const shareBatches = Math.max(record?.shareBonusBatches ?? 0, cookieShareBatches);

  let completedMilestones = 0;
  let nextMilestone: number | null = null;
  for (const m of settings.milestones) {
    if (visits >= m) {
      completedMilestones += 1;
    } else if (nextMilestone === null) {
      nextMilestone = m;
    }
  }

  const totalBatches = completedMilestones + shareBatches;

  return {
    code,
    visits,
    unlockedGalleryCount: settings.initialGalleryLimit + totalBatches * settings.galleryBatchSize,
    unlockedVideoCount: settings.initialVideoLimit + totalBatches * settings.videoBatchSize,
    nextMilestone,
    progressToNext: nextMilestone ? Math.min(visits, nextMilestone) : visits,
  };
}

export function getAllReferralSummary(): { totalCodes: number; totalVerifiedVisits: number; topReferrers: Array<{ code: string; visits: number }> } {
  const store = readReferrals();
  const records = Object.values(store);
  const totalVerifiedVisits = records.reduce((sum, r) => sum + r.visitors.length, 0);
  const topReferrers = records
    .map((r) => ({ code: r.code, visits: r.visitors.length }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 10);

  return {
    totalCodes: records.length,
    totalVerifiedVisits,
    topReferrers,
  };
}

