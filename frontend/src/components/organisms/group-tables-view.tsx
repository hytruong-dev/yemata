"use client";

import * as React from "react";
import { Bell, Plus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  ClinkingBeersSvg,
  KycBadge,
  PrimaryGradientButton,
  SaigonSkylineSvg,
  ZomateLogo,
} from "@/components/atoms";
import {
  GroupTableCard,
  type GroupTableItem,
} from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { cn } from "@/lib/utils";

const INITIAL_TABLES: GroupTableItem[] = [
  {
    id: "t1",
    venueName: "BiaCraft Thảo Điền",
    bannerTitle: "BiaCraft",
    bannerImage: DEMO_MEDIA.venues.biaCraft,
    openSlotsLabel: "Còn 3/6 chỗ",
    hostName: "Tuấn Anh",
    hostAvatar: DEMO_MEDIA.avatars.tuanAnh,
    hostTrust: 4.9,
    timeLabel: "21:00",
    splitRule: "Campuchia",
    drinkTag: "Craft Beer",
    memberAvatars: [
      DEMO_MEDIA.avatars.tuanAnh,
      DEMO_MEDIA.avatars.linhChi,
      DEMO_MEDIA.avatars.quangHy,
    ],
    memberInitials: ["TA", "LC", "QH"],
    extraCount: 2,
    status: "open",
  },
  {
    id: "t2",
    venueName: "The Gin House Q1",
    bannerTitle: "THE GIN HOUSE",
    bannerImage: DEMO_MEDIA.venues.ginHouse,
    openSlotsLabel: "Còn 1/4 chỗ",
    hostName: "Linh Chi",
    hostAvatar: DEMO_MEDIA.avatars.linhChi,
    hostTrust: 4.8,
    timeLabel: "21:30",
    splitRule: "Campuchia",
    drinkTag: "Cocktail",
    memberAvatars: [
      DEMO_MEDIA.avatars.minhAnh,
      DEMO_MEDIA.avatars.quangHy,
      DEMO_MEDIA.avatars.tuanAnh,
    ],
    memberInitials: ["MA", "QH", "TA"],
    extraCount: 1,
    status: "pending",
  },
];

const FILTERS = [
  { label: "Tất cả", icon: "⊞" },
  { label: "Quận 1", icon: "📍" },
  { label: "Thảo Điền", icon: "🌴" },
  { label: "Còn chỗ", icon: "👥" },
];

export function GroupTablesView() {
  const [filter, setFilter] = React.useState("Tất cả");
  const [tables, setTables] = React.useState(INITIAL_TABLES);
  const [selectedId, setSelectedId] = React.useState("t1");
  const selected = tables.find((t) => t.id === selectedId) ?? tables[0];

  const handleJoin = (id: string) => {
    setTables((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: "pending" } : t)),
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 lg:px-8">
      {/* Mobile Header matching 04-mobile-group-tables.png */}
      <div className="flex items-center justify-between lg:hidden">
        <ZomateLogo size="sm" showIcon />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Thông báo"
          className="relative text-[#F8FAFC]"
        >
          <Bell className="size-5" />
          <span className="absolute right-2 top-2 size-2 rounded-full bg-red-500" />
        </Button>
      </div>

      {/* Hero Title + Clinking Beers + Skyline */}
      <div className="relative flex items-end justify-between gap-3 overflow-hidden rounded-2xl py-2">
        <SaigonSkylineSvg className="absolute bottom-0 right-0 h-16 w-48 opacity-55" />
        <div className="relative z-10 flex flex-col">
          <h1 className="text-3xl font-black leading-tight tracking-tight text-[#F8FAFC]">
            Ghép Bàn
            <br />
            <span className="text-[#38BDF8]">Đêm Nay</span>
          </h1>
        </div>
        <div className="relative z-10 flex flex-col items-end gap-2">
          <ClinkingBeersSvg className="size-12" />
          <PrimaryGradientButton
            type="button"
            className="zomate-cta h-10 rounded-full px-5 text-xs font-bold"
          >
            <Plus className="size-4" />
            <span>Tạo bàn</span>
          </PrimaryGradientButton>
        </div>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <Button
            key={item.label}
            type="button"
            size="sm"
            variant={filter === item.label ? "default" : "outline"}
            onClick={() => setFilter(item.label)}
            className={cn(
              "shrink-0 rounded-full px-3.5 text-xs font-semibold",
              filter === item.label
                ? "zomate-cta border-0 text-[#F8FAFC]"
                : "zomate-glass text-[#CBD5E1]",
            )}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          {tables.map((table) => (
            <GroupTableCard
              key={table.id}
              table={table}
              selected={selected.id === table.id}
              onSelect={() => setSelectedId(table.id)}
              onJoin={() => handleJoin(table.id)}
            />
          ))}
        </div>

        {/* Desktop Detail Panel */}
        <div className="hidden lg:col-span-5 lg:block">
          <Card className="zomate-glass rounded-2xl border-0">
            <CardHeader>
              <CardTitle className="text-base font-bold text-[#F8FAFC]">
                Chi tiết bàn: {selected.venueName}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2.5 text-xs">
                <span className="font-semibold text-[#94A3B8]">
                  Thành viên đã vào ({selected.memberAvatars.length})
                </span>
                {selected.memberAvatars.map((src, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-8">
                        <AvatarImage src={src} alt="Member" className="object-cover" />
                        <AvatarFallback className="bg-[#1E3A5F] text-[10px] font-bold">
                          {selected.memberInitials[idx]}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-[#F8FAFC]">
                        {idx === 0
                          ? `${selected.hostName} - Host`
                          : `Thành viên ${selected.memberInitials[idx]}`}
                      </span>
                    </div>
                    <KycBadge label="KYC ✓" />
                  </div>
                ))}
              </div>

              <Separator className="bg-[#1E3A6E]" />

              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-semibold text-[#38BDF8]">
                  Yêu cầu tham gia (1)
                </span>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1E3A6E] bg-[#071124]/60 p-3">
                  <span className="text-xs font-medium text-[#F8FAFC]">
                    Hùng Vương • 4.7★
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 border-[#1E3A6E] bg-[#0C1A36] text-[11px] text-[#94A3B8]"
                    >
                      Từ chối
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 bg-[#2563EB] text-[11px] text-[#F8FAFC]"
                    >
                      Duyệt
                    </Button>
                  </div>
                </div>
              </div>

              <PrimaryGradientButton
                type="button"
                onClick={() => handleJoin(selected.id)}
                className="zomate-cta w-full rounded-full"
              >
                {selected.status === "open"
                  ? "Xin nhập bàn"
                  : "Đã gửi yêu cầu ✓"}
              </PrimaryGradientButton>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
