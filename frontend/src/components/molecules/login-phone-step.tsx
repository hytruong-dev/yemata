"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, ChevronDown, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  LoginBrandMark,
  LoginPhoneIllustration,
  PrimaryGradientButton,
} from "@/components/atoms";
import { LoginGoogleButton } from "@/components/molecules/login-google-button";

function VietnamFlagIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 16"
      className={className}
      aria-hidden
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="24" height="16" rx="2" fill="#DA251D" />
      <polygon
        fill="#FF0"
        points="12,2.4 13.1,5.8 16.8,5.8 13.8,7.9 14.9,11.3 12,9.2 9.1,11.3 10.2,7.9 7.2,5.8 10.9,5.8"
      />
    </svg>
  );
}

export function LoginPhoneStep({
  phone,
  onPhoneChange,
  onBack,
  onContinue,
  sending,
  canResend,
  adultConfirmed,
  googleClientId,
  showOfficialGoogleButton,
  gisReady,
  verifying,
  googleBtnRef,
  onGoogleBlocked,
  onDevGoogleLogin,
}: {
  phone: string;
  onPhoneChange: (value: string) => void;
  onBack: () => void;
  onContinue: () => void;
  sending: boolean;
  canResend: boolean;
  adultConfirmed: boolean;
  googleClientId?: string;
  showOfficialGoogleButton: boolean;
  gisReady: boolean;
  verifying: boolean;
  googleBtnRef: React.RefObject<HTMLDivElement | null>;
  onGoogleBlocked: () => void;
  onDevGoogleLogin: () => void;
}) {
  return (
    <div className="flex min-h-dvh w-full flex-col px-5 pb-8 pt-3">
      <header className="flex items-center">
        <LoginBrandMark size="sm" />
      </header>

      <button
        type="button"
        onClick={onBack}
        className="mt-5 flex size-10 items-center justify-center rounded-full border border-[#38BDF8]/35 bg-[#0C1A36]/75 text-[#E2E8F0] shadow-[0_0_16px_rgba(56,189,248,0.15)] backdrop-blur-sm hover:bg-[#13284D]"
        aria-label="Quay lại"
      >
        <ArrowLeft className="size-4" />
      </button>

      <div className="mt-5 flex flex-1 flex-col">
        <LoginPhoneIllustration className="h-40 w-40" />

        <div className="mt-1 flex flex-col gap-2 text-center">
          <h2 className="text-[1.4rem] font-bold tracking-tight text-white">
            Nhập số điện thoại
          </h2>
          <p className="mx-auto max-w-[17.5rem] text-[13px] leading-relaxed text-[#94A3B8]">
            Chúng tôi sẽ gửi mã OTP đến số điện thoại của bạn để xác thực
          </p>
        </div>

        <div className="mt-6 flex items-center gap-2 rounded-2xl border border-[#38BDF8]/40 bg-[#0C1A36]/85 px-3 py-2.5 shadow-[0_0_24px_rgba(56,189,248,0.18)]">
          <button
            type="button"
            className="flex shrink-0 items-center gap-1.5 border-r border-[#1E3A6E] pr-2.5"
            aria-label="Mã quốc gia Việt Nam +84"
          >
            <VietnamFlagIcon className="h-3.5 w-[21px] rounded-[2px]" />
            <span className="text-sm font-bold text-white">+84</span>
            <ChevronDown className="size-3.5 text-[#64748B]" />
          </button>
          <Input
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            inputMode="tel"
            autoComplete="tel"
            className="h-10 flex-1 border-0 bg-transparent px-1 text-sm font-medium text-white shadow-none placeholder:text-[#64748B] focus-visible:ring-0"
            placeholder="Số điện thoại của bạn"
          />
          {phone ? (
            <button
              type="button"
              onClick={() => onPhoneChange("")}
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#13284D] text-[#94A3B8] hover:text-white"
              aria-label="Xóa số điện thoại"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <PrimaryGradientButton
          type="button"
          disabled={sending || !phone.trim() || !canResend}
          onClick={onContinue}
          className="yemata-cta mt-5 h-12 w-full rounded-full text-[15px] font-bold"
        >
          <span className="flex-1 text-center">
            {sending ? "Đang gửi..." : "Tiếp tục"}
          </span>
          <ArrowRight className="size-4 shrink-0" />
        </PrimaryGradientButton>

        <div className="my-4 flex items-center gap-3">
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

        <p className="mt-auto pt-8 text-center text-[11px] leading-relaxed text-[#64748B]">
          Bằng việc tiếp tục, bạn đồng ý với{" "}
          <span className="font-semibold text-[#38BDF8]">
            Điều khoản sử dụng
          </span>{" "}
          và{" "}
          <span className="font-semibold text-[#38BDF8]">
            Chính sách quyền riêng tư
          </span>
        </p>
      </div>
    </div>
  );
}
