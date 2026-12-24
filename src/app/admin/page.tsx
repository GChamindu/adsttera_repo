"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Link2, LogOut, Plus, Shield, Trash2, Upload } from "lucide-react";
import type { MediaItem, MediaType, SiteSettings } from "@/lib/types";

interface AdminDashboardData {
  stats: {
    totalImages: number;
    totalVideos: number;
    totalPreviews: number;
    totalGalleryViews: number;
    totalVideoViews: number;
    totalReferrals: number;
  };
  media: MediaItem[];
  settings: SiteSettings;
}

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [data, setData] = useState<AdminDashboardData | null>(null);

  // Upload form
  const [uploadType, setUploadType] = useState<MediaType>("gallery");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState("Featured");
  const [files, setFiles] = useState<FileList | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  // External URL form
  const [extUrl, setExtUrl] = useState("");
  const [extTitle, setExtTitle] = useState("");

  // Settings form
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  async function loadDashboard() {
    const res = await fetch("/api/admin/media");
    if (res.status === 401) {
      setAuthed(false);
      return;
    }
    const json: AdminDashboardData = await res.json();
    setAuthed(true);
    setData(json);
    setSettings(json.settings);
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      setAuthError("Incorrect admin password.");
      return;
    }
    setPassword("");
    await loadDashboard();
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthed(false);
    setData(null);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!files || files.length === 0) return;
    const fd = new FormData();
    fd.append("type", uploadType);
    fd.append("title", uploadTitle || "Uploaded Media");
    fd.append("category", uploadCategory || "Featured");
    Array.from(files).forEach((f) => fd.append("files", f));
    const res = await fetch("/api/admin/media", { method: "POST", body: fd });
    if (res.ok) {
      setUploadTitle("");
      setFiles(null);
      setStatusMsg("Uploaded successfully.");
      await loadDashboard();
    }
  }

  async function handleAddExternal(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_external",
        url: extUrl,
        title: extTitle || "External Image",
        category: "External",
      }),
    });
    if (res.ok) {
      setExtUrl("");
      setExtTitle("");
      setStatusMsg("External image added.");
      await loadDashboard();
    }
  }

  async function toggleEnabled(item: MediaItem) {
    await fetch("/api/admin/media", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, patch: { enabled: !item.enabled } }),
    });
    await loadDashboard();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/admin/media?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadDashboard();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    await fetch("/api/admin/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_settings", settings }),
    });
    setStatusMsg("Settings saved.");
    await loadDashboard();
  }

  if (authed === null) {
    return <div className="max-w-md mx-auto p-10 text-center text-sm">Checking session…</div>;
  }

  if (!authed) {
    return (
      <div className="max-w-md mx-auto px-4 pt-12">
        <form
          onSubmit={handleLogin}
          className="rounded-3xl bg-white border border-purple-100 p-7 glow-card space-y-4"
        >
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl brand-gradient text-white flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </span>
            <div>
              <h1 className="font-extrabold text-lg text-[#43008A]">Admin Login</h1>
              <p className="text-xs text-purple-900/60">Protected Media & Settings Dashboard</p>
            </div>
          </div>

          {authError ? <p className="text-xs font-bold text-red-600">{authError}</p> : null}

          <input
            type="password"
            required
            placeholder="Admin Password (default: changeme123)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-purple-200 px-4 py-2.5 text-sm"
          />

          <button
            type="submit"
            className="w-full py-3 rounded-xl cta-gradient text-white font-bold text-sm"
          >
            Sign In
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 pt-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#43008A]">Admin Dashboard</h1>
        <button
          type="button"
          onClick={handleLogout}
          className="px-4 py-2 rounded-full bg-white border border-purple-200 text-xs font-bold text-[#43008A] flex items-center gap-1.5"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>

      {statusMsg ? (
        <div className="rounded-xl bg-purple-100 text-[#43008A] px-4 py-2.5 text-xs font-bold">
          {statusMsg}
        </div>
      ) : null}

      {/* Stats */}
      {data ? (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {[
            ["Images", data.stats.totalImages],
            ["Videos", data.stats.totalVideos],
            ["Call Previews", data.stats.totalPreviews],
            ["Gallery Views", data.stats.totalGalleryViews],
            ["Video Views", data.stats.totalVideoViews],
            ["Referrals", data.stats.totalReferrals],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-2xl bg-white border border-purple-100 p-4 glow-card">
              <p className="text-xs text-purple-900/60">{label}</p>
              <p className="text-xl font-extrabold text-[#7200D9] mt-1">{val}</p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Upload + External Image */}
      <div className="grid md:grid-cols-2 gap-6">
        <form
          onSubmit={handleUpload}
          className="rounded-3xl bg-white border border-purple-100 p-6 glow-card space-y-3"
        >
          <h2 className="font-bold text-base text-[#43008A] flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#E600A9]" /> Upload Media
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={uploadType}
              onChange={(e) => setUploadType(e.target.value as MediaType)}
              className="rounded-xl border border-purple-200 px-3 py-2 text-sm"
            >
              <option value="gallery">Gallery Image</option>
              <option value="video">Video</option>
              <option value="preview">Call Demo Preview</option>
            </select>
            <input
              type="text"
              placeholder="Category"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              className="rounded-xl border border-purple-200 px-3 py-2 text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Title (optional for batch)"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            className="w-full rounded-xl border border-purple-200 px-3 py-2 text-sm"
          />
          <input
            type="file"
            multiple
            onChange={(e) => setFiles(e.target.files)}
            className="w-full text-xs"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl cta-gradient text-white text-xs font-bold"
          >
            Upload Files
          </button>
        </form>

        <form
          onSubmit={handleAddExternal}
          className="rounded-3xl bg-white border border-purple-100 p-6 glow-card space-y-3"
        >
          <h2 className="font-bold text-base text-[#43008A] flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#E600A9]" /> Add Authorized External Image URL
          </h2>
          <input
            type="url"
            required
            placeholder="https://example.com/photo.webp"
            value={extUrl}
            onChange={(e) => setExtUrl(e.target.value)}
            className="w-full rounded-xl border border-purple-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Image Title"
            value={extTitle}
            onChange={(e) => setExtTitle(e.target.value)}
            className="w-full rounded-xl border border-purple-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#43008A] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add External Image
          </button>
        </form>
      </div>

      {/* Settings: Referral Milestones + Adsterra */}
      {settings ? (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-3xl bg-white border border-purple-100 p-6 glow-card space-y-4"
        >
          <h2 className="font-bold text-base text-[#43008A]">
            Site, Referral Milestones & Adsterra Placements
          </h2>
          <div className="grid md:grid-cols-3 gap-3">
            <label className="text-xs font-semibold space-y-1">
              <span>Site Name</span>
              <input
                type="text"
                value={settings.siteName}
                onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                className="w-full rounded-xl border border-purple-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Initial Free Images</span>
              <input
                type="number"
                value={settings.initialGalleryLimit}
                onChange={(e) =>
                  setSettings({ ...settings, initialGalleryLimit: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-purple-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Referral Milestones (comma-separated)</span>
              <input
                type="text"
                value={settings.milestones.join(",")}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    milestones: e.target.value
                      .split(",")
                      .map((n) => Number(n.trim()))
                      .filter((n) => n > 0),
                  })
                }
                className="w-full rounded-xl border border-purple-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-[#43008A]">
            <input
              type="checkbox"
              checked={settings.adsterra.enabled}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  adsterra: { ...settings.adsterra, enabled: e.target.checked },
                })
              }
            />
            <span>Enable Adsterra Placements</span>
          </label>

          <div className="grid md:grid-cols-2 gap-3">
            <input
              type="url"
              placeholder="Adsterra Direct Link URL (explicit click only)"
              value={settings.adsterra.directLinkUrl}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  adsterra: { ...settings.adsterra, directLinkUrl: e.target.value },
                })
              }
              className="rounded-xl border border-purple-200 px-3 py-2 text-sm"
            />
            <input
              type="url"
              placeholder="Adsterra Social Bar Script URL"
              value={settings.adsterra.socialBarScriptUrl}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  adsterra: { ...settings.adsterra, socialBarScriptUrl: e.target.value },
                })
              }
              className="rounded-xl border border-purple-200 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl cta-gradient text-white text-xs font-bold"
          >
            Save Configuration
          </button>
        </form>
      ) : null}

      {/* Media Table */}
      <div className="rounded-3xl bg-white border border-purple-100 p-6 glow-card overflow-x-auto">
        <h2 className="font-bold text-base text-[#43008A] mb-3">Media Library</h2>
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-purple-100 text-purple-900/60">
              <th className="py-2 pr-3">Title</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Source</th>
              <th className="py-2 pr-3">Views</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(data?.media || []).map((item) => (
              <tr key={item.id} className="border-b border-purple-50">
                <td className="py-2 pr-3 font-semibold">{item.title}</td>
                <td className="py-2 pr-3 uppercase">{item.type}</td>
                <td className="py-2 pr-3">{item.source}</td>
                <td className="py-2 pr-3">{item.views}</td>
                <td className="py-2 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => toggleEnabled(item)}
                    className="p-1.5 rounded-lg bg-purple-50 text-[#7200D9]"
                    title={item.enabled ? "Disable" : "Enable"}
                  >
                    {item.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-1.5 rounded-lg bg-red-50 text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

