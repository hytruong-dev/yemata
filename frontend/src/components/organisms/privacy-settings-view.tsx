"use client";

import { MapPin, ShieldCheck } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import {
  SettingsBackButton,
  SettingsListRow,
  SettingsScreen,
  SettingsWordmark,
} from "./settings-chrome";

export function PrivacySettingsView() {
  const { profile, user } = useAuth();
  const verified = Boolean(profile?.isKycVerified ?? user?.isKycVerified);

  return (
    <SettingsScreen>
      <SettingsBackButton href="/settings" />
      <div className="mt-4">
        <SettingsWordmark />
      </div>
      <h1 className="mt-4 text-[34px] font-black leading-tight">
        Quyền riêng tư
      </h1>

      <div className="mt-8 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-3 text-[17px] font-medium">
            <MapPin className="size-5" />
            Vị trí
          </span>
          <span className="text-[15px] text-[#94A3B8]">Làm mờ 200–400 m</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-3 text-[17px] font-medium">
            <ShieldCheck className="size-5" />
            Khuôn mặt
          </span>
          <span className="text-[15px] text-[#94A3B8]">
            {verified ? "Đã xác minh" : "Chưa xác minh"}
          </span>
        </div>
      </div>

      <div className="mt-8 flex flex-col">
        <SettingsListRow
          href="/settings/privacy/permissions"
          label="Quản lý quyền"
        />
        <SettingsListRow href="/settings/blocks" label="Người đã chặn" />
      </div>
    </SettingsScreen>
  );
}
