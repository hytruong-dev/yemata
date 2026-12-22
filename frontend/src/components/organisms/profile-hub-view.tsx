"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Lock, Settings, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { formatFoodLine } from "@/lib/profile-foods";
import { useAuth } from "@/providers/auth-provider";
import { SettingsScreen } from "./settings-chrome";

export function ProfileHubView() {
  const router = useRouter();
  const { profile, user } = useAuth();
  const displayName = profile?.displayName || user?.displayName || "Bạn";
  const avatarUrl = profile?.avatarUrl || DEMO_MEDIA.avatars.minhAnh;
  const isKycVerified = Boolean(profile?.isKycVerified ?? user?.isKycVerified);
  const trustScore = profile?.trustScore ?? user?.trustScore ?? 0;
  const foodLine = formatFoodLine(profile?.favFoods ?? []);

  return (
    <SettingsScreen className="pb-28">
      <div className="flex items-center justify-between">
        <p className="text-[28px] font-black tracking-tight">YÊMATA</p>
        <Link
          href="/settings/account"
          aria-label="Cài đặt"
          className="flex size-10 items-center justify-center text-white"
        >
          <Settings className="size-6" />
        </Link>
      </div>

      <div className="mt-10 flex flex-col items-center text-center">
        <Avatar className="size-[120px] after:border-0">
          <AvatarImage src={avatarUrl} alt={displayName} />
          <AvatarFallback className="bg-[#122033] text-2xl text-white">
            {displayName.slice(0, 1)}
          </AvatarFallback>
        </Avatar>

        <h1 className="mt-5 flex items-center gap-1.5 text-[28px] font-black leading-none">
          {displayName}
          {isKycVerified ? (
            <Check className="size-5 text-[#2DD4EE]" strokeWidth={3} />
          ) : null}
        </h1>
        <p className="mt-2 text-[15px] text-[#94A3B8]">Uy tín {trustScore}/100</p>
        {foodLine ? (
          <p className="mt-2 text-[15px] text-[#CBD5E1]">{foodLine}</p>
        ) : null}
      </div>

      <Button
        type="button"
        onClick={() => router.push("/settings/edit")}
        className="mt-8 h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#2DD4EE]/90"
      >
        Sửa hồ sơ
      </Button>

      <div className="mt-8 flex flex-col">
        <Link
          href="/safety"
          className="flex items-center justify-between py-4 text-[17px] font-medium"
        >
          <span className="flex items-center gap-3">
            <ShieldCheck className="size-5" />
            An toàn
          </span>
          <ChevronRight className="size-5 text-[#94A3B8]" />
        </Link>
        <Link
          href="/settings/privacy"
          className="flex items-center justify-between py-4 text-[17px] font-medium"
        >
          <span className="flex items-center gap-3">
            <Lock className="size-5" />
            Quyền riêng tư
          </span>
          <ChevronRight className="size-5 text-[#94A3B8]" />
        </Link>
      </div>
    </SettingsScreen>
  );
}
