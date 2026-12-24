import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  addMediaItem,
  deleteMediaItem,
  getSettings,
  saveSettings,
  syncAndListMedia,
  updateMediaItem,
} from "@/lib/media-registry";
import { getAllReferralSummary } from "@/lib/referrals";
import type { MediaType } from "@/lib/types";

const ROOT = process.cwd();

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allMedia = syncAndListMedia(undefined, true);
  const settings = getSettings();
  const referrals = getAllReferralSummary();

  const gallery = allMedia.filter((m) => m.type === "gallery");
  const videos = allMedia.filter((m) => m.type === "video");
  const previews = allMedia.filter((m) => m.type === "preview");

  return NextResponse.json({
    stats: {
      totalImages: gallery.length,
      totalVideos: videos.length,
      totalPreviews: previews.length,
      totalGalleryViews: gallery.reduce((s, m) => s + (m.views || 0), 0),
      totalVideoViews: videos.reduce((s, m) => s + (m.views || 0), 0),
      totalReferrals: referrals.totalVerifiedVisits,
    },
    referrals,
    media: allMedia,
    settings,
  });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const type = (String(formData.get("type") || "gallery") as MediaType);
    const title = String(formData.get("title") || "Untitled Media").trim();
    const caption = String(formData.get("caption") || "").trim();
    const category = String(formData.get("category") || "Featured").trim();
    const duration = String(formData.get("duration") || "0:30").trim();
    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files uploaded." }, { status: 400 });
    }

    const folderMap: Record<MediaType, string> = {
      gallery: "gallery",
      video: "videos",
      preview: "previews",
    };
    const folder = folderMap[type] || "gallery";
    const targetDir = path.join(ROOT, "public/media", folder);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const created = [];
    for (const file of files) {
      if (!file || typeof file.arrayBuffer !== "function") continue;
      const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(path.join(targetDir, safeName), buffer);

      const item = addMediaItem({
        id: `${type}:${safeName}`,
        type,
        title: files.length === 1 ? title : path.basename(file.name, path.extname(file.name)),
        caption,
        category,
        url: `/media/${folder}/${safeName}`,
        duration: type === "gallery" ? undefined : duration,
        source: "local",
        enabled: true,
        views: 0,
        createdAt: new Date().toISOString(),
      });
      created.push(item);
    }

    return NextResponse.json({ created });
  }

  const body = await request.json().catch(() => ({}));

  // Add validated external image URL
  if (body.action === "add_external") {
    const rawUrl = String(body.url || "").trim();
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return NextResponse.json({ error: "Only http/https URLs are allowed." }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid image URL." }, { status: 400 });
    }

    const item = addMediaItem({
      id: `ext:${Date.now()}`,
      type: "gallery",
      title: String(body.title || "External Image").trim(),
      caption: String(body.caption || "").trim(),
      category: String(body.category || "Featured").trim(),
      url: rawUrl,
      source: "external",
      enabled: true,
      views: 0,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ item });
  }

  if (body.action === "save_settings") {
    const updated = saveSettings(body.settings || {});
    return NextResponse.json({ settings: updated });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

export async function PATCH(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const updated = updateMediaItem(String(body.id || ""), body.patch || {});
  if (!updated) {
    return NextResponse.json({ error: "Media not found." }, { status: 404 });
  }
  return NextResponse.json({ item: updated });
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = request.nextUrl.searchParams.get("id") || "";
  if (!deleteMediaItem(id)) {
    return NextResponse.json({ error: "Media not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

