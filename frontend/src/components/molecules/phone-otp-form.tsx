"use client";

import * as React from "react";
import { ArrowRight, Phone, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Switch } from "@/components/ui/switch";
import {
  LegalComplianceBanner,
  PrimaryGradientButton,
} from "@/components/atoms";

export function PhoneOtpForm({
  onSuccess,
}: {
  onSuccess?: () => void;
}) {
  const [adultConfirmed, setAdultConfirmed] = React.useState(true);
  const [phone, setPhone] = React.useState("090 123 4567");
  const [otp, setOtp] = React.useState("482910");
  const [secondsLeft, setSecondsLeft] = React.useState(45);

  React.useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  return (
    <Card className="border-[#1E3A5F] bg-[#0F1D36]/85 shadow-[0_24px_60px_rgba(2,8,23,0.65)]">
      <CardContent className="flex flex-col gap-4 p-5">
        {/* 18+ Age Gate Card */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#2563EB]/40 bg-[#0A162C] p-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#0F1D36] text-xs font-extrabold text-[#38BDF8]">
              18+
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-[#F8FAFC]">
                Tôi xác nhận đã đủ 18 tuổi
              </span>
              <span className="text-[11px] text-[#94A3B8]">
                Tuân thủ quy định về độ tuổi sử dụng rượu, bia
              </span>
            </div>
          </div>
          <Switch
            checked={adultConfirmed}
            onCheckedChange={setAdultConfirmed}
            aria-label="Xác nhận đủ 18 tuổi"
          />
        </div>

        {/* No Drink Drive Legal Banner */}
        <LegalComplianceBanner compact />

        {/* Phone Input + Gửi OTP */}
        <div className="flex items-center gap-2 rounded-2xl border border-[#1E3A5F] bg-[#071124]/90 p-1.5 pl-3">
          <Phone className="size-4 shrink-0 text-[#94A3B8]" />
          <span className="border-r border-[#1E3A5F] pr-2 text-xs font-semibold text-[#F8FAFC]">
            +84
          </span>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-9 border-0 bg-transparent px-1 text-sm text-[#F8FAFC] shadow-none focus-visible:ring-0"
            placeholder="090 123 4567"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => setSecondsLeft(45)}
            className="h-9 shrink-0 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#3B82F6] px-3.5 text-xs font-semibold text-[#F8FAFC]"
          >
            Gửi OTP
          </Button>
        </div>

        {/* 6 OTP Slots */}
        <div className="flex flex-col items-center gap-1.5">
          <InputOTP maxLength={6} value={otp} onChange={setOtp}>
            <InputOTPGroup className="gap-2">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <InputOTPSlot
                  key={index}
                  index={index}
                  className="size-11 rounded-xl border border-[#2563EB]/50 bg-[#0A152B] text-base font-bold text-[#F8FAFC] data-[active=true]:border-[#38BDF8] data-[active=true]:ring-[#38BDF8]/30"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <span className="text-[11px] text-[#94A3B8]">
            {secondsLeft > 0 ? `Gửi lại sau ${secondsLeft}s` : "Có thể gửi lại mã OTP"}
          </span>
        </div>

        {/* Primary Submit */}
        <PrimaryGradientButton
          type="button"
          disabled={!adultConfirmed || otp.length < 6}
          onClick={onSuccess}
          className="h-12 w-full rounded-full text-sm"
        >
          <span>Xác nhận & Đăng nhập</span>
          <ArrowRight className="size-4" />
        </PrimaryGradientButton>

        {/* Google Login */}
        <Button
          type="button"
          variant="outline"
          disabled={!adultConfirmed}
          onClick={onSuccess}
          className="h-11 w-full rounded-full border-[#1E3A5F] bg-[#071124]/80 font-medium text-[#F8FAFC] hover:bg-[#13223D]"
        >
          <span className="mr-1 font-extrabold text-[#38BDF8]">G</span>
          <span>| Đăng nhập bằng Google</span>
        </Button>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
          <ShieldCheck className="size-3.5 text-[#38BDF8]" />
          <span>Bảo mật & Xác thực 18+</span>
        </div>
      </CardContent>
    </Card>
  );
}
