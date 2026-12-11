"use client";

import * as React from "react";
import { ArrowRight, MapPin, ShieldCheck, Users } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  NoDrinkDriveSvg,
  PrimaryGradientButton,
  SaigonSkylineSvg,
  YemataLogo,
} from "@/components/atoms";
import { LoginGoogleButton } from "@/components/molecules/login-google-button";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: MapPin,
    label: "Tìm bạn nhậu gần bạn",
  },
  {
    icon: Users,
    label: "Ghép bàn thông minh",
  },
  {
    icon: ShieldCheck,
    label: "An toàn & Văn minh",
  },
] as const;

export function LoginWelcomeStep({
  adultConfirmed,
  onAdultConfirmedChange,
  onContinue,
  onGoToLogin,
  googleClientId,
  showOfficialGoogleButton,
  gisReady,
  verifying,
  googleBtnRef,
  onGoogleBlocked,
  onDevGoogleLogin,
}: {
  adultConfirmed: boolean;
  onAdultConfirmedChange: (value: boolean) => void;
  onContinue: () => void;
  onGoToLogin: () => void;
  googleClientId?: string;
  showOfficialGoogleButton: boolean;
  gisReady: boolean;
  verifying: boolean;
  googleBtnRef: React.RefObject<HTMLDivElement | null>;
  onGoogleBlocked: () => void;
  onDevGoogleLogin: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col items-center gap-1.5 text-center">
        <YemataLogo size="lg" showIcon />
        <p className="text-sm font-medium text-[#94A3B8]">
          Đi nhậu dễ hơn. Gặp bạn thật hơn.
        </p>
      </header>

      <div className="relative overflow-hidden rounded-2xl border border-[#1E3A6E]/80">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url(/brand/login-hero.png)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050D1E] via-[#050D1E]/75 to-[#050D1E]/25" />
        <div className="relative flex min-h-40 flex-col justify-end px-4 pb-4 pt-16">
          <p className="text-lg font-bold leading-snug text-[#F8FAFC]">
            Kết nối bạn nhậu.
            <br />
            Mọi cuộc vui bắt đầu từ đây!
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {FEATURES.map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="yemata-glass flex flex-col items-center gap-2 rounded-2xl px-2 py-3 text-center"
          >
            <div className="flex size-9 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#071633] text-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.25)]">
              <Icon className="size-4" />
            </div>
            <span className="text-[11px] font-semibold leading-tight text-[#CBD5E1]">
              {label}
            </span>
          </div>
        ))}
      </div>

      <div
        className={cn(
          "yemata-glass flex flex-col gap-3 rounded-2xl border px-4 py-4",
          "border-[#38BDF8]/45 shadow-[0_0_24px_rgba(56,189,248,0.18)]",
        )}
      >
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/60 bg-[#071633] text-xs font-black text-[#38BDF8] shadow-[0_0_14px_rgba(56,189,248,0.3)]">
            18+
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-bold text-[#F8FAFC]">
              Xác nhận độ tuổi
            </span>
            <span className="text-[11px] leading-relaxed text-[#94A3B8]">
              Bạn cần đủ 18 tuổi để sử dụng YÊMATA theo Luật phòng chống tác hại
              của rượu, bia. Cam kết trước khi nhận OTP — ngày sinh xác minh sau
              đăng nhập.
            </span>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#1E3A6E] bg-[#071633]/70 px-3 py-3">
          <Checkbox
            checked={adultConfirmed}
            onCheckedChange={(checked) =>
              onAdultConfirmedChange(checked === true)
            }
            aria-label="Cam kết đủ 18 tuổi trước khi đăng nhập"
            className="mt-0.5 size-5 border-[#38BDF8]/70 data-checked:border-[#38BDF8] data-checked:bg-[#2563EB]"
          />
          <span className="text-xs leading-relaxed text-[#E2E8F0]">
            Tôi xác nhận mình đã đủ 18 tuổi và đồng ý với{" "}
            <span className="font-semibold text-[#38BDF8]">
              Điều khoản sử dụng
            </span>
          </span>
        </label>
      </div>

      <div className="yemata-glass relative flex items-center gap-3 overflow-hidden rounded-2xl px-4 py-3">
        <NoDrinkDriveSvg className="size-9" />
        <div className="relative z-10 h-6 w-px bg-[#1E3A6E]" />
        <div className="relative z-10 text-xs font-semibold text-[#F8FAFC]">
          Đã uống rượu, bia —{" "}
          <span className="font-extrabold text-[#38BDF8]">Không lái xe</span>
        </div>
        <SaigonSkylineSvg className="absolute bottom-0 right-0 h-11 w-32 opacity-75" />
      </div>

      <PrimaryGradientButton
        type="button"
        onClick={onContinue}
        className="yemata-cta h-12 w-full rounded-full text-sm font-bold"
      >
        <span className="flex-1 text-center">Tiếp tục</span>
        <ArrowRight className="size-4" />
      </PrimaryGradientButton>

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-[#1E3A6E]" />
        <span className="text-[11px] font-medium text-[#64748B]">Hoặc</span>
        <span className="h-px flex-1 bg-[#1E3A6E]" />
      </div>

      <LoginGoogleButton
        googleClientId={googleClientId}
        showOfficialGoogleButton={showOfficialGoogleButton}
        gisReady={gisReady}
        verifying={verifying}
        adultConfirmed={adultConfirmed}
        googleBtnRef={googleBtnRef}
        onBlockedClick={onGoogleBlocked}
        onDevGoogleLogin={onDevGoogleLogin}
      />

      <p className="text-center text-xs text-[#94A3B8]">
        Đã có tài khoản?{" "}
        <button
          type="button"
          onClick={onGoToLogin}
          className="font-semibold text-[#38BDF8] underline-offset-2 hover:underline"
        >
          Đăng nhập
        </button>
      </p>
    </div>
  );
}
