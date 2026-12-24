import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getSettings } from "./media-registry";
import type { ReferralStats } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const REFERRALS_FILE = path.join(DATA_DIR, "referrals.json");

interface ReferralRecord {
  code: string;
  ownerVisitorId: string;
  visitors: string[]; // unique visitor hashes to prevent self-referrals & repeat visits
  createdAt: string;
}

function readReferrals(): Record<string, ReferralRecord> {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(REFERRALS_FILE)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(REFERRALS_FILE, "utf-8")) || {};
  } catch {
    return {};
  }
}

function writeReferrals(data: Record<string, ReferralRecord>): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(REFERRALS_FILE, JSON.stringify(data, null, 2));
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

export function getReferralStats(code: string): ReferralStats {
  const settings = getSettings();
  const store = readReferrals();
  const visits = store[code]?.visitors.length ?? 0;

  let completedMilestones = 0;
  let nextMilestone: number | null = null;
  for (const m of settings.milestones) {
    if (visits >= m) {
      completedMilestones += 1;
    } else if (nextMilestone === null) {
      nextMilestone = m;
    }
  }

  return {
    code,
    visits,
    unlockedGalleryCount: settings.initialGalleryLimit + completedMilestones * settings.galleryBatchSize,
    unlockedVideoCount: settings.initialVideoLimit + completedMilestones * settings.videoBatchSize,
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

