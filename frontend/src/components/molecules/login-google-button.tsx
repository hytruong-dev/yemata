"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LoginGoogleButton({
  googleClientId,
  showOfficialGoogleButton,
  gisReady,
  verifying,
  adultConfirmed,
  googleBtnRef,
  onBlockedClick,
  onDevGoogleLogin,
}: {
  googleClientId?: string;
  showOfficialGoogleButton: boolean;
  gisReady: boolean;
  verifying: boolean;
  adultConfirmed: boolean;
  googleBtnRef: React.RefObject<HTMLDivElement | null>;
  onBlockedClick: () => void;
  onDevGoogleLogin: () => void;
}) {
  if (!googleClientId) {
    return (
      <Button
        type="button"
        variant="outline"
        disabled={!adultConfirmed || verifying}
        onClick={onDevGoogleLogin}
        className="yemata-glass h-12 w-full rounded-full text-sm font-semibold text-[#F8FAFC] hover:bg-[#13284D]"
      >
        <span className="mr-2 font-black text-[#38BDF8]">G</span>
        <span className="text-[#1E3A6E]">|</span>
        <span className="ml-2">Đăng nhập Google (dev)</span>
      </Button>
    );
  }

  return (
    <div className="relative min-h-12 w-full">
      {!showOfficialGoogleButton ? (
        <Button
          type="button"
          variant="outline"
          disabled={verifying || !gisReady}
          onClick={onBlockedClick}
          className="yemata-glass h-12 w-full rounded-full text-sm font-semibold text-[#F8FAFC] hover:bg-[#13284D]"
        >
          <span className="mr-2 font-black text-[#38BDF8]">G</span>
          <span className="text-[#1E3A6E]">|</span>
          <span className="ml-2">
            {!gisReady
              ? "Đang tải Google..."
              : verifying
                ? "Đang đăng nhập..."
                : "Đăng nhập bằng Google"}
          </span>
        </Button>
      ) : null}
      <div
        ref={googleBtnRef}
        className={cn(
          "flex h-12 w-full items-center justify-center overflow-hidden rounded-full [&_iframe]:!w-full",
          !showOfficialGoogleButton &&
            "pointer-events-none absolute inset-0 opacity-0",
        )}
        aria-hidden={!showOfficialGoogleButton}
      />
    </div>
  );
}
