export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 pt-8">
      <div className="rounded-3xl bg-white border border-purple-100 p-6 md:p-8 glow-card space-y-4">
        <h1 className="text-2xl font-extrabold text-[#43008A]">Privacy Policy</h1>
        <p className="text-sm text-purple-950/80 leading-relaxed">
          We respect your privacy. This website does not require user registration. Essential
          HTTP-only cookies are used solely to associate your referral invitation code and prevent
          duplicate referral counting.
        </p>
        <p className="text-sm text-purple-950/80 leading-relaxed">
          Third-party advertising partners (such as Adsterra) may use standard cookies or device
          identifiers to serve compliant advertisements.
        </p>
      </div>
    </div>
  );
}

