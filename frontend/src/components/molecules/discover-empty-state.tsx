"use client";

import { Button } from "@/components/ui/button";
import { formatRadiusKm, nextDiscoverRadius } from "@/lib/discover-format";

function EmptyTableIllustration() {
  return (
    <svg
      viewBox="0 0 220 160"
      className="h-[148px] w-[220px]"
      aria-hidden
    >
      <ellipse cx="110" cy="138" rx="62" ry="10" fill="#0B1A2E" />
      <rect x="104" y="78" width="12" height="42" rx="3" fill="#8B5A2B" />
      <ellipse cx="110" cy="76" rx="46" ry="12" fill="#C9843A" />
      <ellipse cx="110" cy="72" rx="46" ry="12" fill="#E0A15A" />
      <rect x="107" y="52" width="6" height="22" rx="2" fill="#F4E7C8" />
      <path d="M104 52c8-14 16-8 12 2" fill="#4ADE80" />
      <path d="M110 50c-2-12 10-14 12-4" fill="#22C55E" />
      <g>
        <rect x="42" y="78" width="8" height="38" rx="2" fill="#A16207" />
        <rect x="36" y="70" width="28" height="12" rx="3" fill="#D97706" />
        <rect x="38" y="52" width="8" height="22" rx="2" fill="#B45309" />
        <rect x="36" y="50" width="24" height="6" rx="2" fill="#F59E0B" />
      </g>
      <g>
        <rect x="170" y="78" width="8" height="38" rx="2" fill="#A16207" />
        <rect x="156" y="70" width="28" height="12" rx="3" fill="#D97706" />
        <rect x="174" y="52" width="8" height="22" rx="2" fill="#B45309" />
        <rect x="160" y="50" width="24" height="6" rx="2" fill="#F59E0B" />
      </g>
    </svg>
  );
}

export function DiscoverEmptyState({
  kind,
  radiusMeters,
  onExpand,
}: {
  kind: "ban" | "cap";
  radiusMeters: number;
  onExpand?: (nextMeters: number) => void;
}) {
  const next = nextDiscoverRadius(radiusMeters);
  const noun = kind === "ban" ? "bàn" : "cặp";

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
      <EmptyTableIllustration />
      <h2 className="mt-6 text-[26px] font-extrabold text-white">
        Chưa có {noun} trong {formatRadiusKm(radiusMeters)}
      </h2>
      {next && onExpand ? (
        <Button
          type="button"
          onClick={() => onExpand(next)}
          className="mt-6 h-12 w-full max-w-[280px] rounded-2xl bg-[#2DD4EE] text-[16px] font-extrabold text-black hover:bg-[#38BDF8]"
        >
          Mở rộng lên {formatRadiusKm(next)}
        </Button>
      ) : null}
    </div>
  );
}
