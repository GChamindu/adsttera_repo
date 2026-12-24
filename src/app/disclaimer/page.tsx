export default function DisclaimerPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 pt-8">
      <div className="rounded-3xl bg-white border border-purple-100 p-6 md:p-8 glow-card space-y-4">
        <h1 className="text-2xl font-extrabold text-[#43008A]">Disclaimer</h1>
        <p className="text-sm text-purple-950/80 leading-relaxed">
          The Video Calls section on this website is an interactive demonstration that plays
          prerecorded preview clips. It does not connect you to live individuals or real-time
          video calls.
        </p>
        <p className="text-sm text-purple-950/80 leading-relaxed">
          All media displayed on this platform is uploaded by the site administrator or sourced
          from authorized external URLs.
        </p>
      </div>
    </div>
  );
}

