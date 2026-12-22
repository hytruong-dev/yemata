export function LenDenLantern({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 88 120"
      fill="none"
      aria-hidden
      className={className}
    >
      <path
        d="M44 6v14"
        stroke="#2DD4EE"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M36 20h16"
        stroke="#2DD4EE"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <ellipse
        cx="44"
        cy="58"
        rx="26"
        ry="30"
        stroke="#2DD4EE"
        strokeWidth="2.6"
      />
      <path
        d="M44 28c-10 8-14 18-14 30s4 22 14 30c10-8 14-18 14-30s-4-22-14-30Z"
        stroke="#2DD4EE"
        strokeWidth="2.2"
      />
      <path
        d="M20 48h48M18 58h52M20 68h48"
        stroke="#2DD4EE"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M36 88h16l-3 8H39l-3-8Z"
        stroke="#2DD4EE"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M44 96v10"
        stroke="#2DD4EE"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M38 108c2 4 10 4 12 0"
        stroke="#2DD4EE"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LenDenCountdownRing({
  progress,
  timeLabel,
  className,
}: {
  progress: number;
  timeLabel: string;
  className?: string;
}) {
  const size = 236;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, progress));
  const offset = circumference * (1 - clamped);

  return (
    <div className={className}>
      <div className="relative mx-auto size-[236px]">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="size-full -rotate-90"
          aria-hidden
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(45,212,238,0.16)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#2DD4EE"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p className="font-mono text-[40px] leading-none font-bold tracking-tight text-white tabular-nums">
            {timeLabel}
          </p>
          <p className="mt-2 text-[16px] font-medium text-[#94A3B8]">Đang bật</p>
        </div>
      </div>
    </div>
  );
}

export function LenDenCrescentMoon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden className={className}>
      <path
        d="M30 8.5A16.5 16.5 0 1 0 39.5 30 13.5 13.5 0 0 1 30 8.5Z"
        fill="#F8FAFC"
      />
    </svg>
  );
}

export function LenDenPinOff({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 72" fill="none" aria-hidden className={className}>
      <path
        d="M36 62s18-16.4 18-30a18 18 0 1 0-36 0c0 13.6 18 30 18 30Z"
        stroke="#94A3B8"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx="36" cy="32" r="6.5" stroke="#94A3B8" strokeWidth="3.2" />
      <path
        d="M16 16 56 56"
        stroke="#94A3B8"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
