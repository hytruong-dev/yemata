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

const ACCENT = "#00D4FF";

function FeatureShieldCheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M12 2.2 4.5 5.1v5.3c0 5.2 3.3 9.8 7.5 11.2 4.2-1.4 7.5-6 7.5-11.2V5.1L12 2.2Z"
      />
      <path
        fill="#020617"
        d="M10.55 15.35 7.7 12.5l1.2-1.2 1.65 1.65 3.85-3.85 1.2 1.2-5.05 5.05Z"
      />
    </svg>
  );
}

const FEATURES = [
  { label: "Tìm bạn nhậu gần bạn", color: "text-[#00D4FF]", Icon: Users },
  { label: "Ghép bàn thông minh", color: "text-[#00D4FF]", Icon: MapPin },
  {
    label: "An toàn & Văn minh",
    color: "text-[#22C55E]",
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
    <div className="relative flex min-h-dvh w-full flex-col bg-[#020617]">
      {/* Sharp full-bleed hero — all 4 people, rich contrast */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src="/brand/login-hero.png"
          alt=""
          aria-hidden
          className="absolute inset-x-0 top-0 h-[52%] w-full object-cover object-[center_22%] [filter:contrast(1.12)_saturate(1.18)_brightness(0.92)]"
        />
        {/* Only soft bottom fade — keep photo dark & sharp */}
        <div className="absolute inset-x-0 top-[28%] h-[28%] bg-gradient-to-b from-transparent to-[#020617]" />
        <div className="absolute inset-x-0 bottom-0 h-[52%] bg-[#020617]" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col px-5 pb-5 pt-3">
        <header className="flex items-start justify-between gap-3">
          <LoginBrandMark size="sm" />
          <p className="max-w-[9.5rem] text-right text-[11px] font-semibold leading-snug text-white">
            Đi nhậu dễ hơn.
            <br />
            Gặp bạn thật hơn.
          </p>
        </header>

        <div className="mt-auto flex flex-col items-center gap-2.5 pb-1 pt-4">
          {/* Exact design line breaks + neon accents */}
          <h1 className="w-full text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            <span className="block text-[2.2rem] font-black leading-none tracking-[0.05em]">
              <span style={{ color: ACCENT }}>Y</span>
              <span className="text-white">ÊMATA</span>
            </span>
            <span className="mt-2.5 block text-[1.2rem] font-bold leading-[1.35] text-white">
              Kết nối bạn <span style={{ color: ACCENT }}>nhậu</span>
            </span>
            <span className="mt-0.5 block text-[1.05rem] font-semibold leading-[1.4] text-white">
              Mọi cuộc vui{" "}
              <span className="font-bold" style={{ color: ACCENT }}>
                bắt đầu từ đây!
              </span>
            </span>
          </h1>

          <svg
            width="64"
            height="6"
            viewBox="0 0 64 6"
            aria-hidden
            className="opacity-95"
          >
            <path
              d="M2 4C16 1.2 32 1.2 62 4"
              fill="none"
              stroke={ACCENT}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>

          {/* Feature bar — dark glass, sharp neon */}
          <div className="mt-1 w-full rounded-full border border-[#00D4FF]/35 bg-[#050D1C]/90 px-1 py-2.5 shadow-[0_0_24px_rgba(0,212,255,0.2)]">
            <div className="grid grid-cols-3">
              {FEATURES.map(({ Icon, label, color }, index) => (
                <div
                  key={label}
                  className={`flex flex-col items-center gap-1 px-1 text-center ${
                    index > 0 ? "border-l border-[#00D4FF]/20" : ""
                  }`}
                >
                  <div
                    className={`flex size-9 items-center justify-center rounded-full border border-white/10 bg-[#0A162F] ${color} shadow-[0_0_12px_rgba(0,212,255,0.35)]`}
                  >
                    <Icon className="size-[16px]" strokeWidth={2.4} />
                  </div>
                  <span className="text-[9px] font-bold leading-tight text-white">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Age card — opaque dark + neon edge */}
        <div className="relative mt-5">
          <div className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-[44%]">
            <LoginAgeShield className="size-[3.6rem]" />
          </div>

          <div className="rounded-[1.35rem] border border-[#00D4FF]/70 bg-[#07101F]/97 px-4 pb-3.5 pt-9 shadow-[0_0_32px_rgba(0,212,255,0.28),0_0_10px_rgba(37,99,235,0.35),inset_0_1px_0_rgba(0,212,255,0.2)]">
            <h2 className="text-center text-[15px] font-bold text-white">
              Xác nhận độ tuổi
            </h2>
            <p className="mt-1.5 text-center text-[12px] leading-relaxed text-[#E2E8F0]">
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
                className="mt-0.5 size-[18px] shrink-0 rounded-[4px] border-[#00D4FF] data-checked:border-[#2563EB] data-checked:bg-[#2563EB]"
              />
              <span className="text-[12px] leading-relaxed text-white">
                Tôi xác nhận mình đã đủ 18 tuổi và đồng ý với{" "}
                <span
                  className="font-semibold underline underline-offset-2"
                  style={{ color: ACCENT }}
                >
                  Điều khoản sử dụng
                </span>
              </span>
            </label>

            <PrimaryGradientButton
              type="button"
              onClick={onContinue}
              className="yemata-cta mt-4 flex h-12 w-full items-center justify-center gap-1.5 rounded-full text-[15px] font-bold text-white"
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
            className="font-bold"
            style={{ color: ACCENT }}
          >
            Đăng nhập
          </button>
        </p>
      </div>
    </div>
  );
}
