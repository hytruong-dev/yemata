import { cn } from "@/lib/utils";

export function SaigonSkylineSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 72"
      fill="none"
      preserveAspectRatio="none"
      className={cn("pointer-events-none select-none", className)}
    >
      <path
        d="M0 72V44H16V30H28V48H38V24H52V52H64V36H78V18H86V12H92V18H100V46H114V34H132V52H144V26H158V44H170V16L176 4L182 16V48H198V32H212V50H226V22H242V46H256V36H272V18H284V44H296V28H314V14H324V6H330V14H338V42H350V32H360V72H0Z"
        fill="url(#skylineGrad)"
        fillOpacity="0.42"
      />
      <defs>
        <linearGradient id="skylineGrad" x1="180" y1="4" x2="180" y2="72" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#071124" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function NoDrinkDriveSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={cn("size-10 shrink-0", className)}>
      <circle cx="24" cy="24" r="20" fill="#0A162C" stroke="#EF4444" strokeWidth="3" />
      {/* Beer mug */}
      <rect x="13" y="16" width="11" height="15" rx="2" fill="#F59E0B" />
      <rect x="12" y="13" width="13" height="4.5" rx="2.2" fill="#FFFFFF" />
      {/* Mini car */}
      <path d="M22 29H36L34.5 24.5C34.2 23.6 33.4 23 32.4 23H25.6C24.6 23 23.8 23.6 23.5 24.5L22 29Z" fill="#E2E8F0" />
      <rect x="21" y="28.5" width="16" height="4.5" rx="1.5" fill="#CBD5E1" />
      <circle cx="24.5" cy="33.5" r="2" fill="#0F172A" />
      <circle cx="33.5" cy="33.5" r="2" fill="#0F172A" />
      {/* Prohibition slash */}
      <line x1="10" y1="10" x2="38" y2="38" stroke="#EF4444" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function ClinkingBeersSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 64" fill="none" className={cn("size-14", className)}>
      <path d="M40 6V13M29 10L33 15M51 10L47 15" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" />
      {/* Left Mug */}
      <g transform="rotate(-12 28 38)">
        <rect x="14" y="22" width="22" height="30" rx="4" fill="#F59E0B" stroke="#FDE68A" strokeWidth="2" />
        <path d="M14 29H9C7.5 29 6.5 30.2 6.5 32V42C6.5 43.8 7.5 45 9 45H14" stroke="#E2E8F0" strokeWidth="2.5" />
        <rect x="12" y="17" width="26" height="8" rx="4" fill="#FFFFFF" />
      </g>
      {/* Right Mug */}
      <g transform="rotate(12 52 38)">
        <rect x="44" y="22" width="22" height="30" rx="4" fill="#F59E0B" stroke="#FDE68A" strokeWidth="2" />
        <path d="M66 29H71C72.5 29 73.5 30.2 73.5 32V42C73.5 43.8 72.5 45 71 45H66" stroke="#E2E8F0" strokeWidth="2.5" />
        <rect x="42" y="17" width="26" height="8" rx="4" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function RadarTowerSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 88" fill="none" className={cn("size-20 shrink-0", className)}>
      <path d="M22 24C14 32 14 46 22 54" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
      <path d="M66 24C74 32 74 46 66 54" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
      <path d="M30 30C25 35 25 43 30 48" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M58 30C63 35 63 43 58 48" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="44" cy="39" r="5" fill="#38BDF8" />
      <path d="M44 44L30 78H58L44 44Z" stroke="#38BDF8" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M36 62H52M33 70H55" stroke="#38BDF8" strokeWidth="2" />
      <ellipse cx="44" cy="76" rx="24" ry="6" stroke="#38BDF8" strokeWidth="2" opacity="0.5" />
    </svg>
  );
}

export function VietQrMatrixSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 180" fill="none" className={cn("size-44", className)}>
      <rect width="180" height="180" rx="14" fill="#FFFFFF" />
      {/* 3 Corner Finder Patterns */}
      <g fill="#071124">
        <rect x="14" y="14" width="42" height="42" rx="4" />
        <rect x="20" y="20" width="30" height="30" rx="2" fill="#FFFFFF" />
        <rect x="26" y="26" width="18" height="18" rx="2" />

        <rect x="124" y="14" width="42" height="42" rx="4" />
        <rect x="130" y="20" width="30" height="30" rx="2" fill="#FFFFFF" />
        <rect x="136" y="26" width="18" height="18" rx="2" />

        <rect x="14" y="124" width="42" height="42" rx="4" />
        <rect x="20" y="130" width="30" height="30" rx="2" fill="#FFFFFF" />
        <rect x="26" y="136" width="18" height="18" rx="2" />

        {/* Data Modules */}
        <rect x="66" y="16" width="8" height="8" />
        <rect x="82" y="16" width="8" height="8" />
        <rect x="98" y="16" width="16" height="8" />
        <rect x="66" y="32" width="16" height="8" />
        <rect x="90" y="32" width="8" height="16" />
        <rect x="106" y="32" width="8" height="8" />
        <rect x="66" y="48" width="8" height="16" />
        <rect x="82" y="56" width="16" height="8" />
        <rect x="106" y="48" width="8" height="16" />

        <rect x="16" y="66" width="16" height="8" />
        <rect x="40" y="66" width="8" height="16" />
        <rect x="16" y="82" width="8" height="16" />
        <rect x="32" y="90" width="16" height="8" />
        <rect x="16" y="106" width="24" height="8" />
        <rect x="48" y="106" width="8" height="8" />

        <rect x="126" y="66" width="16" height="8" />
        <rect x="150" y="66" width="14" height="8" />
        <rect x="134" y="82" width="8" height="16" />
        <rect x="150" y="82" width="14" height="16" />
        <rect x="126" y="106" width="16" height="8" />
        <rect x="150" y="106" width="14" height="8" />

        <rect x="66" y="126" width="8" height="16" />
        <rect x="82" y="126" width="16" height="8" />
        <rect x="106" y="126" width="16" height="8" />
        <rect x="130" y="126" width="8" height="16" />
        <rect x="146" y="126" width="18" height="8" />
        <rect x="74" y="142" width="16" height="8" />
        <rect x="98" y="142" width="8" height="22" />
        <rect x="114" y="142" width="16" height="8" />
        <rect x="146" y="142" width="8" height="22" />
        <rect x="66" y="156" width="24" height="8" />
        <rect x="114" y="156" width="24" height="8" />
        <rect x="158" y="156" width="8" height="8" />
      </g>
      {/* Center MB Bank Red Star Emblem */}
      <rect x="72" y="72" width="36" height="36" rx="8" fill="#FFFFFF" />
      <path
        d="M90 77L93.5 85.5L102.5 86L95.5 91.5L97.5 100.5L90 95.5L82.5 100.5L84.5 91.5L77.5 86L86.5 85.5L90 77Z"
        stroke="#EF4444"
        strokeWidth="2.5"
        fill="#FEE2E2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
