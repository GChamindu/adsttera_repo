"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RefreshCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { MediaItem } from "@/lib/types";

type CallStage = "idle" | "incoming" | "active" | "ended" | "error";

export default function VideoCallsDemoPage() {
  const [previews, setPreviews] = useState<MediaItem[]>([]);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [stage, setStage] = useState<CallStage>("idle");
  const [muted, setMuted] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const lastIdRef = useRef<string | null>(null);

  useEffect(() => {
    fetch("/api/media?type=preview")
      .then((r) => r.json())
      .then((d) => setPreviews(d.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (stage !== "active") return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [stage]);

  function pickNonRepeatingPreview(): MediaItem | null {
    if (previews.length === 0) return null;
    if (previews.length === 1) return previews[0];
    const pool = previews.filter((p) => p.id !== lastIdRef.current);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    lastIdRef.current = chosen.id;
    return chosen;
  }

  function startDemoRing() {
    const next = pickNonRepeatingPreview();
    setSelected(next);
    setSeconds(0);
    setStage("incoming");
  }

  function answerCall() {
    if (!selected) {
      setStage("error");
      return;
    }
    setSeconds(0);
    setStage("active");
  }

  const formattedTime = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
    seconds % 60
  ).padStart(2, "0")}`;

  return (
    <div className="max-w-3xl mx-auto px-4 pt-6">
      {/* Honest Prerecorded Demo Notice */}
      <div className="mb-4 rounded-2xl bg-white border border-purple-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#43008A]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E600A9]" />
          <span>Interactive Prerecorded Video Call Demo</span>
        </span>
        <span className="text-[11px] text-purple-900/65">
          Plays clips from <code>/media/previews/</code> (not a live call)
        </span>
      </div>

      {/* Mobile-Inspired Call Phone Frame */}
      <div className="relative mx-auto w-full max-w-md h-[72dvh] min-h-[480px] max-h-[680px] rounded-[36px] brand-gradient p-5 text-white shadow-2xl border-4 border-white/20 flex flex-col justify-between overflow-hidden">
        {stage === "active" && selected ? (
          <video
            key={selected.url}
            src={selected.url}
            autoPlay
            playsInline
            muted={muted}
            onEnded={() => setStage("ended")}
            onError={() => setStage("error")}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : null}

        {/* Subtle gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#17052c]/70 via-transparent to-[#17052c]/85 pointer-events-none" />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold">{selected?.title || "Demo Preview"}</p>
            <p className="text-xs text-white/80">
              {stage === "active" ? formattedTime : "Prerecorded Demo"}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold backdrop-blur">
            Demo Mode
          </span>
        </div>

        {/* Center Stage */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-4">
          {stage === "idle" ? (
            <div className="space-y-4">
              <div className="w-24 h-24 mx-auto rounded-full bg-white/15 border-2 border-white/30 flex items-center justify-center shadow-xl">
                <Phone className="w-10 h-10 text-[#FF1493]" />
              </div>
              <h1 className="text-xl font-extrabold">Try Interactive Call Demo</h1>
              <p className="text-xs text-white/80 max-w-xs mx-auto">
                Simulates a mobile video call interface using prerecorded preview clips.
              </p>
              <button
                type="button"
                onClick={startDemoRing}
                className="cta-gradient px-6 py-3 rounded-full text-sm font-bold shadow-xl hover:scale-105 transition-transform"
              >
                Start Demo Call
              </button>
            </div>
          ) : null}

          {stage === "incoming" ? (
            <div className="space-y-5">
              <div className="w-28 h-28 mx-auto rounded-full bg-white/20 border-4 border-[#FF1493] flex items-center justify-center animate-pulse">
                <Phone className="w-11 h-11 text-white" />
              </div>
              <div>
                <p className="text-lg font-extrabold">{selected?.title || "Preview Clip"}</p>
                <p className="text-xs text-white/80 mt-1">Simulated Incoming Demo Call…</p>
              </div>
              <div className="flex items-center justify-center gap-6 pt-2">
                <button
                  type="button"
                  onClick={() => setStage("idle")}
                  className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-lg"
                  aria-label="Reject demo call"
                >
                  <PhoneOff className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={answerCall}
                  className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center shadow-lg"
                  aria-label="Answer demo call"
                >
                  <Phone className="w-6 h-6" />
                </button>
              </div>
            </div>
          ) : null}

          {stage === "ended" || stage === "error" ? (
            <div className="space-y-4 bg-[#17052c]/80 p-6 rounded-3xl backdrop-blur">
              <p className="font-bold text-base">
                {stage === "error"
                  ? "No preview video could be loaded."
                  : "Prerecorded demo ended"}
              </p>
              <p className="text-xs text-white/75">
                {previews.length === 0
                  ? "Add .mp4 clips to public/media/previews/ or upload in Admin."
                  : "Try another prerecorded clip from the library."}
              </p>
              <button
                type="button"
                onClick={startDemoRing}
                className="cta-gradient px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" /> Try Another Video
              </button>
            </div>
          ) : null}
        </div>

        {/* Bottom Controls + Local PiP */}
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
              aria-label="Toggle mic simulation"
            >
              {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5 text-red-300" />}
            </button>
            <button
              type="button"
              onClick={() => setCamOn((c) => !c)}
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur"
              aria-label="Toggle camera simulation"
            >
              {camOn ? (
                <Camera className="w-5 h-5" />
              ) : (
                <CameraOff className="w-5 h-5 text-red-300" />
              )}
            </button>
            {stage === "active" ? (
              <button
                type="button"
                onClick={() => setStage("ended")}
                className="w-12 h-11 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-lg"
                aria-label="End demo call"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            ) : null}
          </div>

          {stage === "active" && camOn ? (
            <div className="w-16 h-22 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center text-[10px] font-bold backdrop-blur shrink-0">
              You (Sim)
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

