"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Lamp,
  LogOut,
  MessageCircle,
  Search,
  Settings,
  ShieldCheck,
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
  { href: "/discover", label: "Khám phá", icon: Search },
  { href: "/tables", label: "Ghép bàn", icon: Users },
  { href: "/lenden", label: "Lên Đèn", icon: Lamp },
  { href: "/chat", label: "Tin nhắn", icon: MessageCircle },
  { href: "/settings", label: "Cá nhân", icon: Settings },
];

type AppChromeValue = {
  hideNav: boolean;
  setHideNav: (hide: boolean) => void;
};

const AppChromeContext = React.createContext<AppChromeValue>({
  hideNav: false,
  setHideNav: () => {},
});

export function useAppChrome() {
  return React.useContext(AppChromeContext);
}

function isDiscoverPath(pathname: string) {
  return pathname === "/" || pathname === "/discover";
}

function isChatPath(pathname: string) {
  return pathname === "/chat" || pathname.startsWith("/invites");
}

export function AppShell({
  children,
  hideNav: hideNavProp = false,
}: {
  children: React.ReactNode;
  hideNav?: boolean;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#050B18] text-white">{children}</div>
      }
    >
      <AppShellInner hideNav={hideNavProp}>{children}</AppShellInner>
    </React.Suspense>
  );
}

function AppShellInner({
  children,
  hideNav: hideNavProp,
}: {
  children: React.ReactNode;
  hideNav: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { logout, user, status } = useAuth();
  const live = useLiveSession();
  const lenDenActive = live.isActive;
  const [hideNavState, setHideNav] = React.useState(false);

  const chatPanel = searchParams.get("panel");
  const hideChatNav =
    pathname === "/chat" &&
    Boolean(
      searchParams.get("matchId") ||
        searchParams.get("tableId") ||
        searchParams.get("connected") === "1" ||
        chatPanel === "split" ||
        chatPanel === "qr",
    );
  const hideNav =
    hideNavProp ||
    hideNavState ||
    pathname.startsWith("/match") ||
    pathname === "/safety" ||
    pathname.startsWith("/safety/") ||
    pathname.startsWith("/settings/") ||
    hideChatNav;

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

  const chrome = React.useMemo(
    () => ({ hideNav, setHideNav }),
    [hideNav],
  );

  return (
    <AppChromeContext.Provider value={chrome}>
      <div className="min-h-screen bg-[#050B18] text-white lg:flex">
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-white/10 lg:bg-[#050B18] lg:p-5">
          <div className="flex flex-col gap-6">
            <Link href="/discover" className="px-2">
              <YemataLogo size="md" showIcon />
            </Link>

            <nav className="flex flex-col gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  (item.href === "/discover" && isDiscoverPath(pathname)) ||
                  (item.href === "/chat" && isChatPath(pathname)) ||
                  (item.href === "/tables" && pathname.startsWith("/tables")) ||
                  (item.href === "/settings" && pathname.startsWith("/settings")) ||
                  pathname === item.href;
                const showUnread = item.href === "/chat" && totalUnread > 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                      active
                        ? "bg-[#2DD4EE]/15 text-[#2DD4EE]"
                        : "text-[#94A3B8] hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="size-4" />
                      <span>{item.label}</span>
                    </span>
                    {showUnread ? (
                      <span className="min-w-5 rounded-full bg-[#2DD4EE] px-1.5 text-center text-[10px] font-bold text-black">
                        {totalUnread > 99 ? "99+" : totalUnread}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>

            <div className="flex flex-col gap-1 border-t border-white/10 pt-4 text-xs">
              <Link
                href="/kyc"
                className="rounded-lg px-3 py-2 text-[#94A3B8] hover:bg-white/5 hover:text-white"
              >
                Xác minh khuôn mặt
              </Link>
              <Link
                href="/safety"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-[#94A3B8] hover:bg-white/5 hover:text-white"
              >
                <ShieldCheck className="size-3.5" />
                An toàn
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-[#94A3B8] hover:bg-white/5 hover:text-white"
              >
                <LogOut className="size-3.5" />
                Đăng xuất{user?.displayName ? ` (${user.displayName})` : ""}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B1628] px-3.5 py-3">
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-white">Đang Lên Đèn</span>
              <span className="text-[11px] text-[#2DD4EE]">
                {lenDenActive ? live.timeLeft : "Đã tắt"}
              </span>
            </div>
            <Switch
              checked={lenDenActive}
              disabled={live.upsert.isPending || live.end.isPending}
              onCheckedChange={(next) => {
                if (next) {
                  router.push("/lenden");
                  return;
                }
                void live.end.mutateAsync();
              }}
              aria-label="Bật tắt Lên Đèn"
            />
          </div>
        </aside>

        <main className={cn("flex-1", hideNav ? "pb-0" : "pb-24 lg:pb-0")}>
          {children}
        </main>

        {hideNav ? null : (
          <nav className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 items-end border-t border-white/10 bg-[#050B18] px-1 pb-2.5 pt-2 lg:hidden">
            <Link
              href="/discover"
              className={cn(
                "flex flex-col items-center gap-1 text-[11px] font-medium",
                isDiscoverPath(pathname) ? "text-[#2DD4EE]" : "text-[#94A3B8]",
              )}
            >
              <Search className="size-5" />
              <span>Khám phá</span>
            </Link>

            <Link
              href="/tables"
              className={cn(
                "flex flex-col items-center gap-1 text-[11px] font-medium",
                pathname.startsWith("/tables") ? "text-[#2DD4EE]" : "text-[#94A3B8]",
              )}
            >
              <Users className="size-5" />
              <span>Ghép bàn</span>
            </Link>

            <Link
              href="/lenden"
              className={cn(
                "flex flex-col items-center gap-1 text-[11px] font-medium",
                pathname === "/lenden" ? "text-[#2DD4EE]" : "text-[#94A3B8]",
              )}
            >
              <Lamp className="size-5" />
              <span>Lên Đèn</span>
            </Link>

            <Link
              href="/chat"
              className={cn(
                "relative flex flex-col items-center gap-1 text-[11px] font-medium",
                isChatPath(pathname) ? "text-[#2DD4EE]" : "text-[#94A3B8]",
              )}
            >
              <div className="relative">
                <MessageCircle className="size-5" />
                {totalUnread > 0 ? (
                  <span className="absolute -right-2 -top-1 min-w-4 rounded-full bg-[#2DD4EE] px-1 text-center text-[9px] font-bold leading-4 text-black">
                    {totalUnread > 99 ? "99+" : totalUnread}
                  </span>
                ) : null}
              </div>
              <span>Tin nhắn</span>
            </Link>

            <Link
              href="/settings"
              className={cn(
                "flex flex-col items-center gap-1 text-[11px] font-medium",
                pathname.startsWith("/settings") ? "text-[#2DD4EE]" : "text-[#94A3B8]",
              )}
            >
              <Settings className="size-5" />
              <span>Cá nhân</span>
            </Link>
          </nav>
        )}
      </div>
    </AppChromeContext.Provider>
  );
}
