import { cn } from "@/lib/utils";

export function LoginPhoneIllustration({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative mx-auto flex size-28 items-center justify-center",
        className,
      )}
      aria-hidden
    >
      <div className="absolute size-24 rounded-full bg-[#38BDF8]/20 blur-2xl" />
      <svg
        viewBox="0 0 120 120"
        className="relative size-28 drop-shadow-[0_0_28px_rgba(56,189,248,0.55)]"
        fill="none"
      >
        <path
          d="M38 28c0-6.627 5.373-12 12-12h20c6.627 0 12 5.373 12 12v64c0 6.627-5.373 12-12 12H50c-6.627 0-12-5.373-12-12V28z"
          fill="url(#loginPhoneBody)"
          stroke="#38BDF8"
          strokeWidth="2"
        />
        <rect x="52" y="22" width="16" height="4" rx="2" fill="#1E3A6E" />
        <circle cx="60" cy="88" r="4" fill="#38BDF8" opacity="0.85" />
        <path
          d="M86 40c6 4 10 12 10 20s-4 16-10 20"
          stroke="#38BDF8"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M94 34c9 6 14 16 14 26s-5 20-14 26"
          stroke="#7DD3FC"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.45"
        />
        <defs>
          <linearGradient
            id="loginPhoneBody"
            x1="38"
            y1="16"
            x2="82"
            y2="104"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#0C1A36" />
            <stop offset="1" stopColor="#13284D" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

export function LoginOtpIllustration({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative mx-auto flex size-28 items-center justify-center",
        className,
      )}
      aria-hidden
    >
      <div className="absolute size-24 rounded-full bg-[#38BDF8]/20 blur-2xl" />
      <svg
        viewBox="0 0 120 120"
        className="relative size-28 drop-shadow-[0_0_28px_rgba(56,189,248,0.55)]"
        fill="none"
      >
        <rect
          x="22"
          y="36"
          width="76"
          height="52"
          rx="12"
          fill="url(#loginOtpBody)"
          stroke="#38BDF8"
          strokeWidth="2"
        />
        <path
          d="M28 44l32 22 32-22"
          stroke="#7DD3FC"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="70"
          y="68"
          width="36"
          height="22"
          rx="6"
          fill="#071633"
          stroke="#38BDF8"
          strokeWidth="1.5"
        />
        <text
          x="88"
          y="83"
          textAnchor="middle"
          fill="#38BDF8"
          fontSize="10"
          fontWeight="800"
          fontFamily="system-ui,sans-serif"
        >
          OTP
        </text>
        <defs>
          <linearGradient
            id="loginOtpBody"
            x1="22"
            y1="36"
            x2="98"
            y2="88"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#0C1A36" />
            <stop offset="1" stopColor="#13284D" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
