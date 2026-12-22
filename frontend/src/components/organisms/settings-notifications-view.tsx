"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  SettingsBackButton,
  SettingsScreen,
  SettingsWordmark,
} from "./settings-chrome";

function permissionLabel(permission: NotificationPermission | "unsupported") {
  if (permission === "granted") return "Đã bật";
  if (permission === "denied") return "Đã tắt";
  if (permission === "unsupported") return "Trình duyệt không hỗ trợ";
  return "Chưa xin quyền";
}

export function SettingsNotificationsView() {
  const [permission, setPermission] = React.useState<
    NotificationPermission | "unsupported"
  >("default");

  React.useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    setPermission(Notification.permission);
  }, []);

  async function requestPermission() {
    if (!("Notification" in window)) {
      toast.error("Trình duyệt không hỗ trợ thông báo");
      return;
    }
    const next = await Notification.requestPermission();
    setPermission(next);
  }

  return (
    <SettingsScreen>
      <div className="flex items-center justify-between">
        <SettingsBackButton href="/settings/account" />
        <SettingsWordmark />
      </div>
      <h1 className="mt-6 text-[34px] font-black leading-tight">Thông báo</h1>
      <p className="mt-4 text-[16px] text-[#94A3B8]">
        Trạng thái quyền thông báo của trình duyệt: {permissionLabel(permission)}.
      </p>
      {permission !== "granted" && permission !== "unsupported" ? (
        <Button
          type="button"
          onClick={() => void requestPermission()}
          className="mt-8 h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#2DD4EE]/90"
        >
          Xin quyền thông báo
        </Button>
      ) : null}
    </SettingsScreen>
  );
}
