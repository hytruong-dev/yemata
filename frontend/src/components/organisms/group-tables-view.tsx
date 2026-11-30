"use client";

import * as React from "react";
import { Bell, Plus } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  KycBadge,
  PrimaryGradientButton,
  ZomateLogo,
} from "@/components/atoms";
import {
  GroupTableCard,
  type GroupTableItem,
} from "@/components/molecules";
import { cn } from "@/lib/utils";

const INITIAL_TABLES: GroupTableItem[] = [
  {
    id: "t1",
    venueName: "BiaCraft Thảo Điền",
    bannerTitle: "BiaCraft",
    bannerImage: "/assets/venues/venue-biacraft.png",
    openSlotsLabel: "Còn 3/6 chỗ",
    hostName: "Tuấn Anh",
    hostTrust: 4.9,
    timeLabel: "21:00",
    splitRule: "Campuchia",
    drinkTag: "Craft Beer",
    memberInitials: ["TA", "MA", "QH"],
    extraCount: 2,
    status: "open",
  },
  {
    id: "t2",
    venueName: "The Gin House Q1",
    bannerTitle: "THE GIN HOUSE",
    bannerImage: "/assets/venues/venue-ginhouse.png",
    openSlotsLabel: "Còn 1/4 chỗ",
    hostName: "Linh Chi",
    hostTrust: 4.8,
    timeLabel: "21:30",
    splitRule: "Campuchia",
    drinkTag: "Cocktail",
    memberInitials: ["LC", "KL", "MN"],
    extraCount: 1,
    status: "pending",
  },
];

const FILTERS = ["Tất cả", "Quận 1", "Thảo Điền", "Còn chỗ"];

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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 lg:px-8">
      {/* Mobile Header matching 04-mobile-group-tables.png */}
      <div className="flex items-center justify-between lg:hidden">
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

      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
          Ghép Bàn{" "}
          <span className="text-[#38BDF8]">Đêm Nay</span> 🍻
        </h1>
        <PrimaryGradientButton
          type="button"
          className="h-10 rounded-full px-4 text-xs"
        >
          <Plus className="size-4" />
          <span>Tạo bàn</span>
        </PrimaryGradientButton>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={filter === item ? "default" : "outline"}
            onClick={() => setFilter(item)}
            className={cn(
              "rounded-full text-xs",
              filter === item
                ? "bg-[#2563EB] text-[#F8FAFC]"
                : "border-[#1E3A5F] bg-[#0F1D36] text-[#CBD5E1]",
            )}
          >
            {item}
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
          <Card className="border-[#1E3A5F] bg-[#0F1D36]">
            <CardHeader>
              <CardTitle className="text-base font-bold text-[#F8FAFC]">
                Chi tiết bàn: {selected.venueName}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2.5 text-xs">
                <span className="font-semibold text-[#94A3B8]">
                  Thành viên đã vào ({selected.memberInitials.length})
                </span>
                {selected.memberInitials.map((initials, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-7">
                        <AvatarFallback className="bg-[#1E3A5F] text-[10px] font-bold text-[#F8FAFC]">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-[#F8FAFC]">
                        {idx === 0
                          ? `${selected.hostName} - Host`
                          : `Thành viên ${initials}`}
                      </span>
                    </div>
                    <KycBadge label="KYC ✓" />
                  </div>
                ))}
              </div>

              <Separator className="bg-[#1E3A5F]" />

              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-semibold text-[#38BDF8]">
                  Yêu cầu tham gia (1)
                </span>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1E3A5F] bg-[#071124]/60 p-3">
                  <span className="text-xs font-medium text-[#F8FAFC]">
                    Hùng Vương • 4.7★
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 border-[#1E3A5F] bg-[#0F1D36] text-[11px] text-[#94A3B8]"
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
                className="w-full rounded-full"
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
