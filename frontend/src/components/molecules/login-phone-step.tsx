"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, Phone } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  LoginPhoneIllustration,
  PrimaryGradientButton,
} from "@/components/atoms";
import { LoginGoogleButton } from "@/components/molecules/login-google-button";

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
    <div className="flex flex-col gap-5">
      <button
        type="button"
        onClick={onBack}
        className="flex size-10 items-center justify-center rounded-full border border-[#1E3A6E] bg-[#0C1A36] text-[#F8FAFC] hover:bg-[#13284D]"
        aria-label="Quay lại"
      >
        <ArrowLeft className="size-4" />
      </button>

      <LoginPhoneIllustration />

      <div className="flex flex-col gap-1.5 text-center">
        <h2 className="text-xl font-bold text-[#F8FAFC]">
          Nhập số điện thoại
        </h2>
        <p className="text-sm leading-relaxed text-[#94A3B8]">
          Chúng tôi sẽ gửi mã OTP đến số điện thoại của bạn để xác thực.
        </p>
      </div>

      <div className="yemata-glass flex items-center gap-2 rounded-2xl p-1.5 pl-3.5">
        <Phone className="size-4 shrink-0 text-[#CBD5E1]" />
        <span className="shrink-0 whitespace-nowrap border-r border-[#1E3A6E] pr-2.5 text-xs font-bold text-[#F8FAFC]">
          +84
        </span>
        <Input
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          inputMode="tel"
          autoComplete="tel"
          className="h-11 border-0 bg-transparent px-1 text-sm font-medium text-[#F8FAFC] shadow-none focus-visible:ring-0"
          placeholder="Số điện thoại của bạn"
        />
      </div>

      <PrimaryGradientButton
        type="button"
        disabled={sending || !phone.trim() || !canResend}
        onClick={onContinue}
        className="yemata-cta h-12 w-full rounded-full text-sm font-bold"
      >
        <span className="flex-1 text-center">
          {sending ? "Đang gửi..." : "Tiếp tục"}
        </span>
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

      <p className="text-center text-[11px] leading-relaxed text-[#64748B]">
        Bằng việc tiếp tục, bạn đồng ý với{" "}
        <span className="font-semibold text-[#38BDF8]">Điều khoản sử dụng</span>{" "}
        và{" "}
        <span className="font-semibold text-[#38BDF8]">
          Chính sách quyền riêng tư
        </span>
      </p>
    </div>
  );
}
