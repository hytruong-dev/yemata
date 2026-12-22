"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Compass,
  Home,
  LogOut,
  MessageCircle,
  Radar,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { YemataLogo } from "@/components/atoms";
import { cn } from "@/lib/utils";
import { chatApi } from "@/lib/api";
import { bindSocketEvents } from "@/lib/socket";
import { useLiveSession } from "@/hooks/use-live-session";
import { useAuth } from "@/providers/auth-provider";

const NAV_ITEMS = [
  { href: "/discover", label: "Khám phá", icon: Compass },
  { href: "/radar", label: "Radar", icon: Radar },
  { href: "/tables", label: "Bàn nhậu", icon: Users },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/safety", label: "An toàn", icon: ShieldCheck },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { logout, user, status } = useAuth();
  const live = useLiveSession();
  const lenDenActive = live.isActive;

  const unreadQuery = useQuery({
    queryKey: ["conversations", "unread-summary"],
    enabled: status === "authenticated",
    queryFn: () => chatApi.unreadSummary(),
    refetchInterval: 60_000,
  });

  const totalUnread = unreadQuery.data?.totalUnread ?? 0;

  React.useEffect(() => {
    if (status !== "authenticated") return;
    let cleanup = () => {};
    try {
      cleanup = bindSocketEvents({
        onChatMessage: () => {
          void queryClient.invalidateQueries({
            queryKey: ["conversations", "unread-summary"],
          });
        },
      });
    } catch {
      // socket may be unavailable
    }
    return () => cleanup();
  }, [status, queryClient]);

  return (
    <div className="min-h-screen bg-[#071124] text-[#F8FAFC] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#1E3A5F] lg:bg-[#071124] lg:p-5">
        <div className="flex flex-col gap-6">
          <Link href="/discover" className="px-2">
            <YemataLogo size="md" showIcon />
          </Link>

          <nav className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (pathname === "/" && item.href === "/discover");
              const showUnread = item.href === "/chat" && totalUnread > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                    active
                      ? "bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-[#F8FAFC] shadow-[0_8px_20px_rgba(37,99,235,0.35)]"
                      : "text-[#94A3B8] hover:bg-[#0F1D36] hover:text-[#F8FAFC]",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="size-4" />
                    <span>{item.label}</span>
                  </span>
                  {showUnread ? (
                    <span className="min-w-5 rounded-full bg-[#38BDF8] px-1.5 text-center text-[10px] font-bold text-[#050D1E]">
                      {totalUnread > 99 ? "99+" : totalUnread}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex flex-col gap-1 border-t border-[#1E3A5F] pt-4 text-xs">
            <Link
              href="/lenden"
              className="rounded-lg px-3 py-2 text-[#94A3B8] hover:bg-[#0F1D36] hover:text-[#F8FAFC]"
            >
              Trạng thái Lên Đèn
            </Link>
            <Link
              href="/kyc"
              className="rounded-lg px-3 py-2 text-[#94A3B8] hover:bg-[#0F1D36] hover:text-[#F8FAFC]"
            >
              Xác minh khuôn mặt
            </Link>
            <Link
              href="/settings"
              className="rounded-lg px-3 py-2 text-[#94A3B8] hover:bg-[#0F1D36] hover:text-[#F8FAFC]"
            >
              Cài đặt
            </Link>
            <Link
              href="/match"
              className="rounded-lg px-3 py-2 text-[#94A3B8] hover:bg-[#0F1D36] hover:text-[#F8FAFC]"
            >
              Match & Quán Trung Tâm
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-[#94A3B8] hover:bg-[#0F1D36] hover:text-[#F8FAFC]"
            >
              <LogOut className="size-3.5" />
              Đăng xuất{user?.displayName ? ` (${user.displayName})` : ""}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1E3A5F] bg-[#0F1D36] px-3.5 py-3">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-[#F8FAFC]">
              Đang Lên Đèn
            </span>
            <span className="text-[11px] text-[#38BDF8]">
              {lenDenActive ? live.timeLeft : "Đã tắt"}
            </span>
          </div>
          <Switch
            checked={lenDenActive}
            disabled={live.upsert.isPending || live.end.isPending}
            onCheckedChange={(next) => void live.toggle(next)}
            aria-label="Bật tắt Lên Đèn"
          />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 pb-24 lg:pb-0">{children}</main>

      {/* Mobile 5-Tab Bottom Navigation with Glass Rounded Top & Center Glowing Lên Đèn Button */}
      <nav className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 items-end rounded-t-[26px] border-t border-[#38BDF8]/30 bg-[#08152C]/95 px-2 pb-2.5 pt-2 shadow-[0_-8px_32px_rgba(37,99,235,0.28)] backdrop-blur-xl lg:hidden">
        <Link
          href="/discover"
          className={cn(
            "flex flex-col items-center gap-1 text-[11px] font-medium",
            pathname === "/" || pathname === "/discover"
              ? "text-[#38BDF8]"
              : "text-[#94A3B8]",
          )}
        >
          <Home className="size-5" />
          <span>Khám phá</span>
        </Link>

        <Link
          href="/radar"
          className={cn(
            "flex flex-col items-center gap-1 text-[11px] font-medium",
            pathname === "/radar" ? "text-[#38BDF8]" : "text-[#94A3B8]",
          )}
        >
          <Radar className="size-5" />
          <span>Radar</span>
        </Link>

        {/* Center Floating Glowing Lên Đèn Cocktail Button */}
        <Link
          href="/lenden"
          className="flex flex-col items-center gap-1 text-[11px] font-semibold text-[#F8FAFC]"
        >
          <span className="-mt-6 flex size-13 items-center justify-center rounded-full border-2 border-[#38BDF8] bg-[#0A1933] p-1 shadow-[0_0_24px_rgba(56,189,248,0.65)]">
            <img
              src="/assets/icons/lenden-cocktail.png"
              alt="Lên Đèn"
              className="size-9 object-contain"
            />
          </span>
          <span className={pathname === "/lenden" ? "text-[#38BDF8]" : "text-[#CBD5E1]"}>
            Lên Đèn
          </span>
        </Link>

        <Link
          href="/chat"
          className={cn(
            "relative flex flex-col items-center gap-1 text-[11px] font-medium",
            pathname === "/chat" ? "text-[#38BDF8]" : "text-[#94A3B8]",
          )}
        >
          <div className="relative">
            <MessageCircle className="size-5" />
            {totalUnread > 0 ? (
              <span className="absolute -right-2 -top-1 min-w-4 rounded-full bg-[#38BDF8] px-1 text-center text-[9px] font-bold leading-4 text-[#050D1E]">
                {totalUnread > 99 ? "99+" : totalUnread}
              </span>
            ) : null}
          </div>
          <span>Tin nhắn</span>
        </Link>

        <Link
          href="/tables"
          className={cn(
            "flex flex-col items-center gap-1 text-[11px] font-medium",
            pathname === "/tables" || pathname === "/safety"
              ? "text-[#38BDF8]"
              : "text-[#94A3B8]",
          )}
        >
          <User className="size-5" />
          <span>Bàn nhậu</span>
        </Link>
      </nav>
    </div>
  );
}
