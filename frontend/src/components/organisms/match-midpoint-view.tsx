"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, MessageCircle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  PrimaryGradientButton,
  ZomateLogo,
} from "@/components/atoms";
import {
  MidpointVenueCard,
  type MidpointVenueItem,
} from "@/components/molecules";

const MIDPOINT_VENUES: MidpointVenueItem[] = [
  {
    id: "v1",
    rank: 1,
    name: "BiaCraft Artisan Ales",
    distanceLabel: "420m",
    rating: 4.8,
    category: "Craft Beer",
    imageUrl: "/assets/venues/venue-biacraft.png",
  },
  {
    id: "v2",
    rank: 2,
    name: "The Gin House",
    distanceLabel: "650m",
    rating: 4.7,
    category: "Cocktail",
    imageUrl: "/assets/venues/venue-ginhouse.png",
  },
  {
    id: "v3",
    rank: 3,
    name: "Pasteur Street Brewing",
    distanceLabel: "780m",
    rating: 4.9,
    category: "Craft Beer",
    imageUrl: "/assets/venues/venue-pasteur.png",
  },
];

export function MatchMidpointView() {
  const router = useRouter();
  const [selectedId, setSelectedId] = React.useState("v1");

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-6 px-4 py-6">
      <div className="flex w-full items-center justify-between lg:hidden">
        <ZomateLogo size="sm" showIcon />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Thông báo"
          className="text-[#F8FAFC]"
        >
          <Bell className="size-5" />
        </Button>
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-3xl font-extrabold italic tracking-tight text-[#F8FAFC] drop-shadow-[0_0_20px_rgba(56,189,248,0.6)]">
          Kèo Khớp Rồi! 🍻
        </h1>
        <p className="text-sm text-[#CBD5E1]">
          Bạn và <strong className="text-[#38BDF8]">Minh Anh</strong> cùng hợp gu{" "}
          <strong className="text-[#38BDF8]">92%</strong>
        </p>
      </div>

      {/* Two Real Avatars with Neon Heart */}
      <div className="relative flex items-center justify-center gap-4">
        <div className="flex flex-col items-center gap-2">
          <Avatar className="size-24 border-2 border-[#38BDF8] shadow-[0_0_30px_rgba(56,189,248,0.55)]">
            <AvatarImage src="/assets/avatars/user-thao-vy.png" alt="Minh Anh" className="object-cover" />
            <AvatarFallback className="bg-[#0F1D36] text-xl font-bold text-[#F8FAFC]">
              MA
            </AvatarFallback>
          </Avatar>
          <span className="rounded-full border border-[#1E3A5F] bg-[#0F1D36] px-3 py-0.5 text-xs font-semibold text-[#F8FAFC]">
            Minh Anh
          </span>
        </div>

        <img
          src="/assets/icons/heart-neon.png"
          alt="Match"
          className="size-12 object-contain drop-shadow-[0_0_20px_rgba(56,189,248,0.8)]"
        />

        <div className="flex flex-col items-center gap-2">
          <Avatar className="size-24 border-2 border-[#2563EB] shadow-[0_0_30px_rgba(37,99,235,0.55)]">
            <AvatarImage src="/assets/avatars/user-minh-anh.png" alt="Bạn" className="object-cover" />
            <AvatarFallback className="bg-[#0F1D36] text-xl font-bold text-[#F8FAFC]">
              QH
            </AvatarFallback>
          </Avatar>
          <span className="rounded-full border border-[#1E3A5F] bg-[#0F1D36] px-3 py-0.5 text-xs font-semibold text-[#CBD5E1]">
            Bạn
          </span>
        </div>
      </div>

      <div className="flex w-full flex-col gap-3 rounded-2xl border border-[#1E3A5F] bg-[#0F1D36]/75 p-4 shadow-[0_0_24px_rgba(37,99,235,0.2)]">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-bold text-[#F8FAFC]">
            📍 Top 3 Quán Trung Tâm
          </h2>
          <p className="text-[11px] text-[#94A3B8]">
            Gần nhau nhất, chill nhất, hợp nhất cho buổi hẹn của bạn!
          </p>
        </div>
        {MIDPOINT_VENUES.map((venue) => (
          <MidpointVenueCard
            key={venue.id}
            venue={venue}
            selected={selectedId === venue.id}
            onSelect={() => setSelectedId(venue.id)}
          />
        ))}
      </div>

      <div className="flex w-full flex-col items-center gap-3">
        <PrimaryGradientButton
          type="button"
          onClick={() => router.push("/chat")}
          className="h-12 w-full rounded-full text-sm"
        >
          <MessageCircle className="size-4" />
          <span>Nhắn tin & Chốt kèo ngay</span>
        </PrimaryGradientButton>
        <button
          type="button"
          onClick={() => router.push("/discover")}
          className="text-xs font-medium text-[#38BDF8] underline"
        >
          Tiếp tục khám phá &gt;
        </button>
      </div>
    </div>
  );
}
