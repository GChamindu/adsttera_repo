"use client";

export function AdSlot({ html, label = "Advertisement" }: { html?: string; label?: string }) {
  if (!html || !html.trim()) return null;

  return (
    <div className="my-4 w-full flex flex-col items-center justify-center">
      <span className="text-[10px] uppercase tracking-wider text-purple-900/45 mb-1">
        {label}
      </span>
      <div
        className="w-full max-w-[728px] min-h-[56px] rounded-xl bg-white border border-purple-100/80 shadow-sm flex items-center justify-center overflow-hidden p-2"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

