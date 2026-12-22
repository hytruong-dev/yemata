"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ApiError, profileApi } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";
import {
  SettingsBackButton,
  SettingsListRow,
  SettingsScreen,
  SettingsWordmark,
} from "./settings-chrome";
import { Separator } from "@/components/ui/separator";

export function SettingsAccountView() {
  const router = useRouter();
  const { logout } = useAuth();
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  async function confirmLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      await profileApi.deleteAccount();
      toast.success("Tài khoản đã được xóa");
      setDeleteOpen(false);
      await logout();
      router.replace("/login");
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Không xóa được tài khoản",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SettingsScreen>
      <div className="flex items-center justify-between">
        <SettingsBackButton href="/settings" />
        <SettingsWordmark />
      </div>
      <h1 className="mt-6 text-[34px] font-black leading-tight">Cài đặt</h1>

      <div className="mt-8 flex flex-col">
        <SettingsListRow href="/settings/privacy" label="Quyền riêng tư" />
        <Separator className="bg-white/15" />
        <SettingsListRow href="/settings/notifications" label="Thông báo" />
        <Separator className="bg-white/15" />
        <SettingsListRow href="/settings/blocks" label="Đã chặn" />
        <Separator className="bg-white/15" />
        <SettingsListRow label="Đăng xuất" onClick={() => setLogoutOpen(true)} />
        <Separator className="bg-white/15" />
      </div>

      <div className="mt-auto flex justify-center pt-16">
        <button
          type="button"
          onClick={() => setDeleteOpen(true)}
          className="py-3 text-[17px] font-semibold text-[#EF4444]"
        >
          Xóa tài khoản
        </button>
      </div>

      <Sheet open={logoutOpen} onOpenChange={setLogoutOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="rounded-t-[28px] border-0 bg-[#122033] px-5 pb-8 pt-6 text-white"
        >
          <SheetHeader className="p-0 text-left">
            <SheetTitle className="text-[28px] font-black text-white">
              Đăng xuất?
            </SheetTitle>
            <SheetDescription className="sr-only">
              Xác nhận đăng xuất khỏi YÊMATA.
            </SheetDescription>
          </SheetHeader>
          <Button
            type="button"
            disabled={loggingOut}
            onClick={() => void confirmLogout()}
            className="mt-6 h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#2DD4EE]/90"
          >
            Đăng xuất
          </Button>
          <button
            type="button"
            onClick={() => setLogoutOpen(false)}
            className="mt-4 w-full py-2 text-center text-[17px] font-semibold text-white"
          >
            Hủy
          </button>
        </SheetContent>
      </Sheet>

      <Sheet open={deleteOpen} onOpenChange={setDeleteOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="rounded-t-[28px] border-0 bg-[#122033] px-5 pb-8 pt-6 text-white"
        >
          <SheetHeader className="p-0 text-left">
            <SheetTitle className="text-[28px] font-black text-white">
              Xóa tài khoản?
            </SheetTitle>
            <SheetDescription className="mt-2 text-[16px] text-[#94A3B8]">
              Hồ sơ và tin nhắn sẽ bị xóa vĩnh viễn.
            </SheetDescription>
          </SheetHeader>
          <Button
            type="button"
            disabled={deleting}
            onClick={() => void confirmDelete()}
            className="mt-6 h-14 w-full rounded-2xl bg-[#EF4444] text-[18px] font-extrabold text-white hover:bg-[#DC2626]"
          >
            {deleting ? "Đang xóa..." : "Xóa vĩnh viễn"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setDeleteOpen(false)}
            className="mt-3 h-14 w-full rounded-2xl bg-[#1E2A3D] text-[17px] font-bold text-white hover:bg-[#1E2A3D]/80 hover:text-white"
          >
            Hủy
          </Button>
        </SheetContent>
      </Sheet>
    </SettingsScreen>
  );
}
