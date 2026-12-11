"use client";

import * as React from "react";
import { ArrowRight, MapPin, Users } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  LoginAgeShield,
  LoginBrandMark,
  PrimaryGradientButton,
} from "@/components/atoms";
import { LoginGoogleButton } from "@/components/molecules/login-google-button";

function FeatureShieldCheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M12 2.2 4.5 5.1v5.3c0 5.2 3.3 9.8 7.5 11.2 4.2-1.4 7.5-6 7.5-11.2V5.1L12 2.2Z"
      />
      <path
        fill="#04101F"
        d="M10.55 15.35 7.7 12.5l1.2-1.2 1.65 1.65 3.85-3.85 1.2 1.2-5.05 5.05Z"
      />
    </svg>
  );
}

const FEATURES = [
  {
    label: "Tìm bạn nhậu gần bạn",
    color: "text-[#38BDF8]",
    Icon: Users,
  },
  {
    label: "Ghép bàn thông minh",
    color: "text-[#38BDF8]",
    Icon: MapPin,
  },
  {
    label: "An toàn & Văn minh",
    color: "text-[#4ADE80]",
    Icon: FeatureShieldCheckIcon,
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
    <div className="relative flex min-h-dvh w-full flex-col">
      <div className="absolute inset-0 overflow-hidden bg-[#020617]">
        {/* Fit width so all 4 people stay visible (no heavy zoom crop) */}
        <div
          className="absolute inset-x-0 top-0 h-[58%] bg-[length:100%_auto] bg-[center_top] bg-no-repeat"
          style={{ backgroundImage: "url(/brand/login-hero.png)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#020617]/30 via-transparent to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#020617] via-[#020617]/88 to-transparent" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col px-5 pb-5 pt-3">
        <header className="flex items-start justify-between gap-3">
          <LoginBrandMark size="sm" />
          <p className="max-w-[9.25rem] text-right text-[11px] font-medium leading-snug text-white/90">
            Đi nhậu dễ hơn.
            <br />
            Gặp bạn thật hơn.
          </p>
        </header>

        {/* Hero — centered like design */}
        <div className="mt-auto flex flex-col items-center gap-3 pb-2 pt-6">
          <h1 className="w-full text-center">
            <span className="block text-[2.15rem] font-black leading-none tracking-[0.06em] drop-shadow-[0_2px_18px_rgba(0,0,0,0.7)]">
              <span className="bg-gradient-to-b from-[#7DD3FC] to-[#38BDF8] bg-clip-text text-transparent">
                Y
              </span>
              <span className="text-white">ÊMATA</span>
            </span>
            <span className="mt-2.5 block text-[1.2rem] font-bold leading-snug text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
              Kết nối bạn{" "}
              <span className="text-[#38BDF8]">nhậu</span>
            </span>
            <span className="mt-1 block text-[1.05rem] font-semibold leading-snug text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]">
              Mọi cuộc vui{" "}
              <span className="font-bold text-[#38BDF8]">bắt đầu từ đây!</span>
            </span>
          </h1>

          {/* Cyan swoosh under slogan */}
          <svg
            width="72"
            height="8"
            viewBox="0 0 72 8"
            className="text-[#38BDF8]"
            aria-hidden
          >
            <path
              d="M2 5.5C18 1.5 36 1.5 70 5.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.9"
            />
          </svg>

          {/* Feature pill bar */}
          <div className="mt-1 w-full rounded-full border border-[#38BDF8]/25 bg-[#071224]/55 px-1.5 py-2.5 shadow-[0_0_28px_rgba(56,189,248,0.22)] backdrop-blur-md">
            <div className="grid grid-cols-3">
              {FEATURES.map(({ Icon, label, color }, index) => (
                <div
                  key={label}
                  className={`flex flex-col items-center gap-1.5 px-1 text-center ${
                    index > 0 ? "border-l border-white/10" : ""
                  }`}
                >
                  <div
                    className={`flex size-9 items-center justify-center rounded-full bg-[#0B1B36]/80 ${color} shadow-[0_0_14px_rgba(56,189,248,0.35)]`}
                  >
                    <Icon className="size-[17px]" strokeWidth={2.25} />
                  </div>
                  <span className="text-[9px] font-semibold leading-tight text-white">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Age card — 18+ sits on top edge */}
        <div className="relative mt-5">
          <div className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-[42%]">
            <LoginAgeShield className="size-[3.75rem] drop-shadow-[0_0_20px_rgba(56,189,248,0.85)]" />
          </div>

          <div className="rounded-[1.35rem] border border-[#38BDF8]/60 bg-[#0A162F]/82 px-4 pb-3.5 pt-9 shadow-[0_0_36px_rgba(37,99,235,0.4),0_0_14px_rgba(56,189,248,0.25),inset_0_1px_0_rgba(186,230,253,0.25)] backdrop-blur-xl">
            <h2 className="text-center text-[15px] font-bold tracking-tight text-white">
              Xác nhận độ tuổi
            </h2>
            <p className="mt-1.5 text-center text-[12px] leading-relaxed text-[#CBD5E1]">
              Bạn cần đủ 18 tuổi để sử dụng YÊMATA và tuân thủ quy định pháp luật
              Việt Nam.
            </p>

            <label className="mt-3.5 flex cursor-pointer items-start gap-2.5">
              <Checkbox
                checked={adultConfirmed}
                onCheckedChange={(checked) =>
                  onAdultConfirmedChange(checked === true)
                }
                aria-label="Cam kết đủ 18 tuổi trước khi đăng nhập"
                className="mt-0.5 size-[18px] shrink-0 rounded-[4px] border-[#38BDF8] data-checked:border-[#2563EB] data-checked:bg-[#2563EB]"
              />
              <span className="text-[12px] leading-relaxed text-[#F1F5F9]">
                Tôi xác nhận mình đã đủ 18 tuổi và đồng ý với{" "}
                <span className="font-semibold text-[#38BDF8] underline underline-offset-2">
                  Điều khoản sử dụng
                </span>
              </span>
            </label>

            <PrimaryGradientButton
              type="button"
              onClick={onContinue}
              className="yemata-cta mt-4 flex h-12 w-full items-center justify-center gap-1.5 rounded-full text-[15px] font-bold"
            >
              Tiếp tục
              <ArrowRight className="size-4 shrink-0" />
            </PrimaryGradientButton>

            <div className="my-3 flex items-center gap-3">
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
          </div>
        </div>

        <p className="mt-3.5 text-center text-[12px] text-[#94A3B8]">
          Đã có tài khoản?{" "}
          <button
            type="button"
            onClick={onGoToLogin}
            className="font-semibold text-[#38BDF8]"
          >
            Đăng nhập
          </button>
        </p>
      </div>
    </div>
  );
}
