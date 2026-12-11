"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  LoginOtpIllustration,
  PrimaryGradientButton,
} from "@/components/atoms";
import { formatOtpCountdown, formatVnPhoneDisplay } from "@/hooks/use-login-auth";

export function LoginOtpStep({
  phone,
  otp,
  onOtpChange,
  onBack,
  onChangePhone,
  onResend,
  onConfirm,
  secondsLeft,
  sending,
  verifying,
}: {
  phone: string;
  otp: string;
  onOtpChange: (value: string) => void;
  onBack: () => void;
  onChangePhone: () => void;
  onResend: () => void;
  onConfirm: () => void;
  secondsLeft: number;
  sending: boolean;
  verifying: boolean;
}) {
  const canResend = secondsLeft <= 0 && !sending;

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

      <LoginOtpIllustration />

      <div className="flex flex-col gap-1.5 text-center">
        <h2 className="text-xl font-bold text-[#F8FAFC]">Nhập mã OTP</h2>
        <p className="text-sm leading-relaxed text-[#94A3B8]">
          Chúng tôi đã gửi mã gồm 6 chữ số đến{" "}
          <span className="font-semibold text-[#E2E8F0]">
            {formatVnPhoneDisplay(phone)}
          </span>{" "}
          <button
            type="button"
            onClick={onChangePhone}
            className="font-semibold text-[#38BDF8] underline-offset-2 hover:underline"
          >
            (Thay đổi)
          </button>
        </p>
      </div>

      <div className="flex flex-col items-center gap-2">
        <InputOTP maxLength={6} value={otp} onChange={onOtpChange}>
          <InputOTPGroup className="gap-2">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <InputOTPSlot
                key={index}
                index={index}
                className="yemata-glass size-12 rounded-xl text-lg font-bold text-[#F8FAFC] data-[active=true]:border-[#38BDF8] data-[active=true]:shadow-[0_0_16px_rgba(56,189,248,0.45)]"
              />
            ))}
          </InputOTPGroup>
        </InputOTP>

        <div className="flex flex-col items-center gap-1 text-[11px]">
          {secondsLeft > 0 ? (
            <span className="font-semibold text-[#38BDF8]">
              Mã có hiệu lực trong {formatOtpCountdown(secondsLeft)}
            </span>
          ) : (
            <span className="text-[#64748B]">Mã đã hết hạn gửi lại</span>
          )}
          <span className="text-[#94A3B8]">
            Bạn chưa nhận được mã?{" "}
            <button
              type="button"
              disabled={!canResend}
              onClick={onResend}
              className="font-semibold text-[#38BDF8] underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? "Đang gửi..." : "Gửi lại mã"}
            </button>
          </span>
        </div>
      </div>

      <PrimaryGradientButton
        type="button"
        disabled={otp.length < 6 || verifying}
        onClick={onConfirm}
        className="yemata-cta h-12 w-full rounded-full text-sm font-bold"
      >
        <span className="flex-1 text-center">
          {verifying ? "Đang xác nhận..." : "Xác nhận"}
        </span>
        <ArrowRight className="size-4" />
      </PrimaryGradientButton>
    </div>
  );
}
