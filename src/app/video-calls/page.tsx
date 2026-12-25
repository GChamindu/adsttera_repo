"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RefreshCw,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { SiteSettings } from "@/lib/types";
import type { LiveStreamItem } from "@/lib/external-feeds";
import { AdSlot } from "@/components/AdSlot";
import { AdPlacement } from "@/components/advertising/AdPlacement";
import { trackSiteInteraction } from "@/lib/analytics";
import { notify } from "@/lib/notify";

type CallStage = "idle" | "incoming" | "active" | "busy" | "ended";

const CALL_LIMIT_SECONDS = 15;

export default function VideoCallsPage() {
  const [streams, setStreams] = useState<LiveStreamItem[]>([]);
  const [categories, setCategories] = useState<Array<{ key: string; label: string; flag: string }>>([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [selected, setSelected] = useState<LiveStreamItem | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  const [stage, setStage] = useState<CallStage>("idle");
  const [muted, setMuted] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [camError, setCamError] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const lastIdRef = useRef<string | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const errorCountRef = useRef<number>(0);

  const loadStreams = useCallback(async (category: string) => {
    try {
      const res = await fetch(`/api/live?category=${encodeURIComponent(category)}&limit=30`);
      const data = await res.json();
      setStreams(data.streams || []);
      setCategories(data.categories || []);
      setSettings(data.settings || null);
    } catch {
      // keep existing pool
    }
  }, []);

  useEffect(() => {
    loadStreams(activeCategory);
  }, [activeCategory, loadStreams]);

  const stopCamera = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  }, []);

  const ensureCamera = useCallback(async () => {
    if (!camOn) return;
    if (localStreamRef.current) {
      if (localVideoRef.current && !localVideoRef.current.srcObject) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCamError(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 640 } },
        audio: false,
      });
      localStreamRef.current = stream;
      setCamError(false);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    } catch {
      setCamError(true);
    }
  }, [camOn]);

  useEffect(() => {
    if (stage === "active" && camOn && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [stage, camOn]);

  useEffect(() => {
    if (stage !== "active" || !selected || !remoteVideoRef.current) return;
    const vid = remoteVideoRef.current;
    vid.muted = muted;
    vid.load();
    vid.play().catch(() => {
      vid.muted = true;
      setMuted(true);
      vid.play().catch(() => {});
    });
  }, [stage, selected, muted]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // 15-second call timer -> triggers "User is busy" alert
  useEffect(() => {
    if (stage !== "active") return;
    const id = setInterval(() => {
      setSeconds((prev) => {
        const next = prev + 1;
        if (next >= CALL_LIMIT_SECONDS) {
          setStage("busy");
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [stage]);

  function pickNextCaller(): LiveStreamItem | null {
    if (streams.length === 0) return null;
    if (streams.length === 1) return streams[0];
    const pool = streams.filter((s) => s.id !== lastIdRef.current);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    lastIdRef.current = chosen.id;
    return chosen;
  }

  async function startCall(directAnswer = false) {
    await ensureCamera();
    const next = pickNextCaller();
    trackSiteInteraction({ action: "call_start", section: "video_calls", itemId: next?.id, label: next?.username });
    setSelected(next);
    setSeconds(0);
    setStage(directAnswer && next ? "active" : "incoming");
  }

  async function answerCall() {
    await ensureCamera();
    if (!selected) {
      const next = pickNextCaller();
      setSelected(next);
    }
    setSeconds(0);
    setStage("active");
  }

  function endCall() {
    trackSiteInteraction({ action: "call_end", section: "video_calls", itemId: selected?.id, label: selected?.username });
    stopCamera();
    setStage("ended");
  }

  function toggleCam() {
    setCamOn((prev) => {
      const next = !prev;
      if (!next) {
        stopCamera();
      } else if (stage === "active" || stage === "incoming") {
        ensureCamera();
      }
      return next;
    });
  }

  const formattedTime = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
    seconds % 60
  ).padStart(2, "0")}`;

  return (
    <div className="max-w-3xl mx-auto px-4 pt-6 pb-16">
      {/* Category Selector */}
      {categories.length > 0 ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                activeCategory === cat.key
                  ? "cta-gradient text-white shadow"
                  : "bg-white text-[#43008A] border border-purple-100 hover:border-[#7200D9]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      ) : null}

      {/* Mobile-Inspired Live Call Frame */}
      <div className="relative mx-auto w-full max-w-md h-[74dvh] min-h-[500px] max-h-[700px] rounded-[36px] brand-gradient p-5 text-white shadow-2xl border-4 border-white/20 flex flex-col justify-between overflow-hidden">
        {/* Remote Caller (Second User) Video */}
        {(stage === "active" || stage === "busy") && selected ? (
          <video
            ref={remoteVideoRef}
            key={selected.videoUrl}
            src={selected.videoUrl}
            poster={selected.thumbUrl}
            autoPlay
            loop
            playsInline
            muted={muted}
            onPlaying={() => {
              errorCountRef.current = 0;
            }}
            onError={() => {
              if (streams.length <= 1 || errorCountRef.current >= streams.length) return;
              errorCountRef.current += 1;
              const fallback = pickNextCaller();
              if (fallback) setSelected(fallback);
            }}
            className={`absolute inset-0 w-full h-full object-cover ${
              stage === "busy" ? "blur-md brightness-50" : ""
            }`}
          />
        ) : null}

        <div className="absolute inset-0 bg-gradient-to-b from-[#17052c]/75 via-transparent to-[#17052c]/90 pointer-events-none" />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold flex items-center gap-1.5">
              {selected ? `${selected.countryFlag} ${selected.username}` : "Live Cam Match"}
            </p>
            <p className="text-xs text-white/80">
              {stage === "active"
                ? `${formattedTime} • Connected`
                : stage === "busy"
                ? "User Busy"
                : `${streams.length} girls online now`}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold backdrop-blur">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            LIVE HD
          </span>
        </div>

        {/* Center Stage */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-3">
          {stage === "idle" ? (
            <div className="space-y-4">
              <div className="w-24 h-24 mx-auto rounded-full bg-white/15 border-2 border-white/30 flex items-center justify-center shadow-xl">
                <Video className="w-10 h-10 text-[#FF1493]" />
              </div>
              <h1 className="text-xl font-extrabold">1-on-1 Live Video Call</h1>
              <p className="text-xs text-white/85 max-w-xs mx-auto">
                Opens your camera and connects you instantly with random live cam girls.
              </p>
              <button
                type="button"
                onClick={() => {
                  notify("Video Calls: Start Call");
                  startCall(false);
                }}
                disabled={streams.length === 0}
                className="cta-gradient px-6 py-3 rounded-full text-sm font-bold shadow-xl hover:scale-105 transition-transform disabled:opacity-60"
              >
                {streams.length === 0 ? "Loading Live Girls..." : "Start Live Call"}
              </button>
            </div>
          ) : null}

          {stage === "incoming" ? (
            <div className="space-y-5">
              <div className="w-28 h-28 mx-auto rounded-full bg-white/20 border-4 border-[#FF1493] overflow-hidden flex items-center justify-center animate-pulse shadow-2xl">
                {selected?.thumbUrl ? (
                  <img
                    src={selected.thumbUrl}
                    alt={selected.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Phone className="w-11 h-11 text-white" />
                )}
              </div>
              <div>
                <p className="text-lg font-extrabold">
                  {selected?.countryFlag} {selected?.username || "Incoming Caller"}
                </p>
                <p className="text-xs text-white/80 mt-1">Incoming Live Video Call…</p>
              </div>
              <div className="flex items-center justify-center gap-6 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    notify("Video Calls: End Call");
                    endCall();
                  }}
                  className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-lg"
                  aria-label="Decline call"
                >
                  <PhoneOff className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    notify("Video Calls: Answer Call");
                    answerCall();
                  }}
                  className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center shadow-lg animate-bounce"
                  aria-label="Answer call"
                >
                  <Phone className="w-6 h-6" />
                </button>
              </div>
            </div>
          ) : null}

          {stage === "busy" ? (
            <div className="w-full max-w-xs space-y-3.5 bg-[#17052c]/90 p-5 rounded-3xl border border-white/15 backdrop-blur-md shadow-2xl">
              <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <p className="font-extrabold text-base">User is busy right now</p>
                <p className="text-xs text-white/75 mt-1">
                  {selected?.username} switched to another private session. Try another girl!
                </p>
              </div>
              <button
                type="button"
                onClick={() => startCall(true)}
                className="w-full cta-gradient py-3 rounded-full text-xs font-bold inline-flex items-center justify-center gap-2 shadow-lg hover:scale-[1.02] transition-transform"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Another Girl Now</span>
              </button>
              <AdPlacement
                placementId="video_calls_busy"
                enabled={Boolean(settings?.adsterra.enabled && settings?.adsterra.directLinkUrl)}
                directLinkUrl={settings?.adsterra.directLinkUrl}
                label="Unlock Unlimited VIP Cam"
                className="w-full py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              />
            </div>
          ) : null}

          {stage === "ended" ? (
            <div className="space-y-4 bg-[#17052c]/85 p-6 rounded-3xl backdrop-blur border border-white/10">
              <p className="font-bold text-base">Call Ended</p>
              <p className="text-xs text-white/75">
                Ready to match with another online girl?
              </p>
              <button
                type="button"
                onClick={() => startCall(true)}
                className="cta-gradient px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" /> Call Another Girl
              </button>
            </div>
          ) : null}
        </div>

        {/* Bottom Controls + Real User Camera PiP */}
        <div className="relative z-10 flex items-end justify-between gap-3">
          <div className="flex items-center gap-2.5 mx-auto">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur"
              aria-label="Toggle speaker"
            >
              {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setMicOn((m) => !m)}
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur"
              aria-label="Toggle mic"
            >
              {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5 text-red-300" />}
            </button>
            <button
              type="button"
              onClick={toggleCam}
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur"
              aria-label="Toggle camera"
            >
              {camOn ? (
                <Camera className="w-5 h-5" />
              ) : (
                <CameraOff className="w-5 h-5 text-red-300" />
              )}
            </button>
            {stage === "active" || stage === "busy" ? (
              <button
                type="button"
                onClick={() => {
                  notify("Video Calls: End Call");
                  endCall();
                }}
                className="w-12 h-11 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-lg"
                aria-label="End call"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            ) : null}
          </div>

          {/* Local User Live Camera PiP */}
          {(stage === "active" || stage === "incoming" || stage === "busy") && camOn ? (
            <div className="w-20 h-28 rounded-2xl bg-black/60 border-2 border-white/35 overflow-hidden flex items-center justify-center shrink-0 shadow-xl relative">
              {camError ? (
                <span className="text-[10px] font-bold text-white/75 text-center px-1">
                  Cam Off
                </span>
              ) : (
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover -scale-x-100"
                />
              )}
              <span className="absolute bottom-1 left-1.5 text-[9px] font-bold bg-black/60 px-1.5 rounded">
                You
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {settings?.adsterra.enabled && settings.adsterra.inlineBannerHtml ? (
        <div className="mt-6">
          <AdSlot html={settings.adsterra.inlineBannerHtml} label="Sponsored" />
        </div>
      ) : null}
    </div>
  );
}
