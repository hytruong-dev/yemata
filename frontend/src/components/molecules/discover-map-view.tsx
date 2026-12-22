"use client";

import { Button } from "@/components/ui/button";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { formatTimeSlotLabel, tableCoverForVibe } from "@/lib/discover-format";
import type { Coordinates, DiscoveryCandidate, GroupTableListItem, TimeSlot } from "@/lib/api";

type MapPin = {
  id: string;
  lat: number;
  lng: number;
};

function projectPin(
  center: Coordinates,
  pin: MapPin,
  radiusMeters: number,
) {
  const dLat = (pin.lat - center.lat) * 111_320;
  const dLng =
    (pin.lng - center.lng) * 111_320 * Math.cos((center.lat * Math.PI) / 180);
  const scale = 38 / Math.max(radiusMeters, 1000);
  const x = Math.min(88, Math.max(12, 50 + dLng * scale));
  const y = Math.min(82, Math.max(14, 50 - dLat * scale));
  return { x, y };
}

function ForkKnifePin() {
  return (
    <span className="flex size-8 items-center justify-center rounded-full bg-[#2DD4EE] text-black shadow-[0_0_16px_rgba(45,212,238,0.55)]">
      <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden>
        <path
          d="M8 3v8M6 3v5a2 2 0 0 0 4 0V3M8 11v10M16 3v18M16 3c2.2 0 4 2.2 4 5v2h-4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function DiscoverMapView({
  tab,
  center,
  radiusMeters,
  tables,
  candidates,
  selectedTableId,
  timeSlot,
  onSelectTable,
  onViewTable,
}: {
  tab: "ban" | "cap";
  center: Coordinates;
  radiusMeters: number;
  tables: GroupTableListItem[];
  candidates: DiscoveryCandidate[];
  selectedTableId?: string;
  timeSlot: TimeSlot | "all";
  onSelectTable: (id: string) => void;
  onViewTable: (id: string) => void;
}) {
  const pins: MapPin[] =
    tab === "ban"
      ? tables.map((table) => ({ id: table.id, lat: table.lat, lng: table.lng }))
      : candidates.flatMap((candidate) => {
          const loc = candidate.radarLocation;
          if (!loc) return [];
          return [{ id: candidate.userId, lat: loc.lat, lng: loc.lng }];
        });

  const selected =
    tables.find((table) => table.id === selectedTableId) || tables[0];

  return (
    <div className="relative -mx-5 mt-2 min-h-[calc(100dvh-220px)] overflow-hidden">
      <div className="absolute inset-0 bg-[#071526]">
        <svg
          viewBox="0 0 360 640"
          className="absolute inset-0 size-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden
        >
          <rect width="360" height="640" fill="#071526" />
          <path
            d="M250 0c18 70 70 90 48 170-18 64 10 110-8 170-16 54 8 90-20 150-22 48 6 90-18 150"
            fill="#0B3A5A"
          />
          <path
            d="M0 80h360M0 150h360M0 230h360M0 310h360M0 390h360M0 470h360M0 550h360"
            stroke="#123154"
            strokeWidth="1.2"
          />
          <path
            d="M40 0v640M90 0v640M150 0v640M210 0v640M280 0v640M330 0v640"
            stroke="#123154"
            strokeWidth="1.2"
          />
          <path
            d="M0 120c80 20 140-30 220 10s90 10 140-20"
            stroke="#1B4A73"
            strokeWidth="8"
            fill="none"
          />
          <circle cx="70" cy="210" r="18" fill="#0E3A2A" />
          <circle cx="300" cy="430" r="22" fill="#0E3A2A" />
        </svg>

        <span className="absolute left-6 top-16 text-[11px] font-semibold tracking-wide text-white/45">
          QUẬN 3
        </span>
        <span className="absolute right-10 top-24 text-[11px] font-semibold tracking-wide text-white/45">
          QUẬN 1
        </span>
        <span className="absolute left-5 bottom-36 text-[11px] font-semibold tracking-wide text-white/45">
          QUẬN 10
        </span>
        <span className="absolute right-8 bottom-40 text-[11px] font-semibold tracking-wide text-white/45">
          QUẬN 4
        </span>
        <span className="absolute left-8 bottom-24 text-[11px] font-semibold tracking-wide text-white/45">
          QUẬN 5
        </span>
        <span className="absolute right-6 top-[46%] text-[13px] font-semibold text-white/35">
          Sài Gòn
        </span>

        <div className="absolute left-1/2 top-1/2 size-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#2DD4EE]/10" />
        <div className="absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#2DD4EE]/35" />

        {pins.map((pin) => {
          const pos = projectPin(center, pin, radiusMeters);
          return (
            <button
              key={pin.id}
              type="button"
              aria-label="Chọn điểm trên bản đồ"
              className="absolute -translate-x-1/2 -translate-y-full"
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              onClick={() => {
                if (tab === "ban") onSelectTable(pin.id);
              }}
            >
              <ForkKnifePin />
            </button>
          );
        })}

        <div className="absolute left-1/2 top-1/2 z-10 flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#2DD4EE] shadow-[0_0_18px_rgba(45,212,238,0.9)]" />
      </div>

      {tab === "ban" && selected ? (
        <div className="absolute inset-x-4 bottom-4 z-20 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0B1628]/95 p-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
          <img
            src={tableCoverForVibe(selected.vibeCategory) || DEMO_MEDIA.venues.biaCraft}
            alt=""
            className="size-12 rounded-xl object-cover"
          />
          <p className="min-w-0 flex-1 truncate text-[15px] font-bold text-white">
            {selected.title} · {formatTimeSlotLabel(timeSlot === "all" ? "tonight" : timeSlot)}
          </p>
          <Button
            type="button"
            onClick={() => onViewTable(selected.id)}
            className="h-10 rounded-xl bg-[#2DD4EE] px-4 text-[14px] font-extrabold text-black hover:bg-[#38BDF8]"
          >
            Xem bàn
          </Button>
        </div>
      ) : null}
    </div>
  );
}
