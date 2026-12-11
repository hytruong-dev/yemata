"use client";

import * as React from "react";
import { ArrowRight, MapPin, ShieldCheck, Users } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  LoginAgeShield,
  LoginBrandMark,
  NoDrinkDriveSvg,
  PrimaryGradientButton,
} from "@/components/atoms";
import { LoginGoogleButton } from "@/components/molecules/login-google-button";

const FEATURES = [
  { icon: MapPin, label: "Tìm bạn nhậu gần bạn" },
  { icon: Users, label: "Ghép bàn thông minh" },
  { icon: ShieldCheck, label: "An toàn & Văn minh" },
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
    <div className="relative flex min-h-[100dvh] w-full flex-col overflow-y-auto">
      {/* Full-bleed hero */}
      <div className="absolute inset-0">
        <div
          className="absolute inset-0 bg-cover bg-[center_20%]"
          style={{ backgroundImage: "url(/brand/login-hero.png)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#020617]/55 via-[#020617]/35 to-[#020617]" />
        <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#020617] via-[#020617]/95 to-transparent" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col px-5 pb-6 pt-4">
        {/* Top bar: logo left + slogan right */}
        <header className="flex items-start justify-between gap-3">
          <LoginBrandMark size="sm" />
          <p className="max-w-[9.5rem] text-right text-[11px] font-medium leading-snug text-[#E2E8F0]/90">
            Đi nhậu dễ hơn.
            <br />
            Gặp bạn thật hơn.
          </p>
        </header>

        {/* Hero copy + features over image */}
        <div className="mt-6 flex flex-1 flex-col justify-end gap-5 pb-3">
          <h1 className="max-w-[17.5rem] text-[1.55rem] font-extrabold leading-[1.28] tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
            <span className="text-[#38BDF8]">YÊMATA</span> Kết nối bạn nhậu.
            <br />
            Mọi cuộc vui{" "}
            <span className="text-[#38BDF8]">bắt đầu từ đây!</span>
          </h1>

          <div className="grid grid-cols-3 gap-2">
            {FEATURES.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex flex-col items-center gap-1.5 text-center"
              >
                <div className="flex size-10 items-center justify-center rounded-full border border-[#38BDF8]/50 bg-[#0B1B36]/55 text-[#38BDF8] shadow-[0_0_18px_rgba(56,189,248,0.4)] backdrop-blur-md">
                  <Icon className="size-[18px]" strokeWidth={2.25} />
                </div>
                <span className="text-[10px] font-semibold leading-tight text-[#F1F5F9] drop-shadow">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Age gate glass card — CTA/Google/footer inside card per mock */}
        <div className="mt-1 rounded-[1.75rem] border border-[#38BDF8]/55 bg-[#0B1528]/85 px-4 pb-3.5 pt-4 shadow-[0_0_40px_rgba(56,189,248,0.22)] backdrop-blur-xl">
          <LoginAgeShield className="mb-1 size-12" />
          <h2 className="text-center text-[15px] font-bold text-white">
            Xác nhận độ tuổi
          </h2>
          <p className="mt-1 text-center text-[11px] leading-relaxed text-[#94A3B8]">
            Bạn cần đủ 18 tuổi để sử dụng YÊMATA và tuân thủ quy định pháp luật
            Việt Nam.
            <span className="mt-0.5 block text-[10px] text-[#64748B]">
              Cam kết trước OTP — ngày sinh xác minh sau đăng nhập.
            </span>
          </p>

          <label className="mt-3 flex cursor-pointer items-start gap-2.5">
            <Checkbox
              checked={adultConfirmed}
              onCheckedChange={(checked) =>
                onAdultConfirmedChange(checked === true)
              }
              aria-label="Cam kết đủ 18 tuổi trước khi đăng nhập"
              className="mt-0.5 size-[18px] shrink-0 border-[#38BDF8]/80 data-checked:border-[#38BDF8] data-checked:bg-[#2563EB]"
            />
            <span className="text-[11px] leading-relaxed text-[#E2E8F0]">
              Tôi xác nhận mình đã đủ 18 tuổi và đồng ý với{" "}
              <span className="font-semibold text-[#38BDF8]">
                Điều khoản sử dụng
              </span>
            </span>
          </label>

          <PrimaryGradientButton
            type="button"
            onClick={onContinue}
            className="yemata-cta mt-3.5 h-11 w-full rounded-full text-sm font-bold"
          >
            <span className="flex-1 text-center">Tiếp tục</span>
            <ArrowRight className="size-4" />
          </PrimaryGradientButton>

          <div className="my-2.5 flex items-center gap-3">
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

          <p className="mt-2.5 text-center text-[11px] text-[#94A3B8]">
            Đã có tài khoản?{" "}
            <button
              type="button"
              onClick={onGoToLogin}
              className="font-semibold text-[#38BDF8] underline-offset-2 hover:underline"
            >
              Đăng nhập
            </button>
          </p>

          {/* Parity Law 44 — compact footer inside card */}
          <div className="mt-2 flex items-center justify-center gap-1.5">
            <NoDrinkDriveSvg className="size-4 opacity-80" />
            <p className="text-[9px] font-medium text-[#64748B]">
              Đã uống rượu, bia —{" "}
              <span className="font-bold text-[#38BDF8]">Không lái xe</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
