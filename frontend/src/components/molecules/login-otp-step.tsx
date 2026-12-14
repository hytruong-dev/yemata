"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  LoginBrandMark,
  LoginOtpIllustration,
  PrimaryGradientButton,
} from "@/components/atoms";
import {
  formatOtpCountdown,
  formatVnPhoneDisplay,
} from "@/hooks/use-login-auth";

export function LoginOtpStep({
  phone,
  otp,
  onOtpChange,
  onBack,
  onChangePhone,
  onResend,
  onConfirm,
  secondsLeft,
  resendSecondsLeft,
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
  resendSecondsLeft: number;
  sending: boolean;
  verifying: boolean;
}) {
  const canResend = resendSecondsLeft <= 0 && !sending;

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
        <LoginOtpIllustration className="h-40 w-40" />

        <div className="mt-1 flex flex-col gap-2 text-center">
          <h2 className="text-[1.4rem] font-bold tracking-tight text-white">
            Nhập mã OTP
          </h2>
          <p className="mx-auto max-w-[19rem] text-[13px] leading-relaxed text-[#94A3B8]">
            Chúng tôi đã gửi mã gồm 6 chữ số đến{" "}
            <span className="font-bold text-[#38BDF8]">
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

        <div className="mt-6 flex flex-col items-center gap-3.5">
          <InputOTP maxLength={6} value={otp} onChange={onOtpChange}>
            <InputOTPGroup className="gap-2.5 rounded-none">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <InputOTPSlot
                  key={index}
                  index={index}
                  className="size-[3.15rem] rounded-xl border border-[#2A4A7A] bg-[#0C1A36]/95 text-lg font-bold text-white shadow-[0_0_14px_rgba(56,189,248,0.14)] first:rounded-xl first:border last:rounded-xl data-[active=true]:border-[#38BDF8] data-[active=true]:ring-0 data-[active=true]:shadow-[0_0_20px_rgba(56,189,248,0.5)] [&_.animate-caret-blink]:bg-[#38BDF8]"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>

          <div className="flex flex-col items-center gap-1.5 text-[12px]">
            {secondsLeft > 0 ? (
              <span className="font-semibold text-[#38BDF8]">
                Mã có hiệu lực trong {formatOtpCountdown(secondsLeft)}
              </span>
            ) : (
              <span className="text-[#64748B]">Mã đã hết hạn — gửi lại mã</span>
            )}
            <span className="text-[#94A3B8]">
              Bạn chưa nhận được mã?{" "}
              <button
                type="button"
                disabled={!canResend}
                onClick={onResend}
                className="font-semibold text-[#38BDF8] underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sending
                  ? "Đang gửi..."
                  : resendSecondsLeft > 0
                    ? `Gửi lại (${resendSecondsLeft}s)`
                    : "Gửi lại mã"}
              </button>
            </span>
          </div>
        </div>

        <PrimaryGradientButton
          type="button"
          disabled={otp.length < 6 || verifying}
          onClick={onConfirm}
          className="yemata-cta mt-7 h-12 w-full rounded-full text-[15px] font-bold"
        >
          <span className="flex-1 text-center">
            {verifying ? "Đang xác nhận..." : "Xác nhận"}
          </span>
          <ArrowRight className="size-4 shrink-0" />
        </PrimaryGradientButton>
      </div>
    </div>
  );
}
