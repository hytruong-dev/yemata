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
  const shellClass =
    "h-12 w-full rounded-full border border-white/30 bg-[#050B18] text-sm font-semibold text-white hover:bg-[#0C1A36]";

  if (!googleClientId) {
    return (
      <Button
        type="button"
        variant="outline"
        disabled={!adultConfirmed || verifying}
        onClick={onDevGoogleLogin}
        className={shellClass}
      >
        <GoogleGlyph />
        <span className="ml-2">Đăng nhập Google (dev)</span>
      </Button>
    );
  }

  const label = !gisReady
    ? "Đang tải Google..."
    : verifying
      ? "Đang đăng nhập..."
      : "Đăng nhập bằng Google";

  return (
    <div className="relative h-12 w-full">
      {/* Design shell — decorative when GIS overlay is the real control */}
      <Button
        type="button"
        variant="outline"
        disabled={verifying || !gisReady}
        onClick={showOfficialGoogleButton ? undefined : onBlockedClick}
        className={cn(
          shellClass,
          showOfficialGoogleButton && "pointer-events-none",
        )}
        tabIndex={showOfficialGoogleButton ? -1 : 0}
        aria-hidden={showOfficialGoogleButton || undefined}
      >
        <GoogleGlyph />
        <span className="ml-2">{label}</span>
      </Button>
      {/* GIS iframe: interactive when ready — never aria-hidden while focusable */}
      <div
        ref={googleBtnRef}
        className={cn(
          "absolute inset-0 z-10 overflow-hidden rounded-full",
          "[&_div]:!h-full [&_div]:!w-full [&_iframe]:!h-full [&_iframe]:!w-full",
          // Keep GIS clickable but never show its white chrome over our shell
          "opacity-[0.001]",
          !showOfficialGoogleButton && "pointer-events-none opacity-0",
        )}
        // Block focus/interaction only when overlay is inactive (not aria-hidden)
        inert={!showOfficialGoogleButton ? true : undefined}
      />
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden>
      <path
        fill="#EA4335"
        d="M12 10.2v3.6h5.1c-.2 1.2-1.5 3.6-5.1 3.6-3.1 0-5.6-2.5-5.6-5.6S8.9 6.2 12 6.2c1.8 0 3 .7 3.7 1.4l2.5-2.4C16.8 3.8 14.6 2.8 12 2.8 6.9 2.8 2.8 6.9 2.8 12S6.9 21.2 12 21.2c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.7H12z"
      />
      <path
        fill="#4285F4"
        d="M12 21.2c2.5 0 4.6-.8 6.1-2.2l-3-2.4c-.8.6-1.9 1-3.1 1-2.4 0-4.4-1.6-5.1-3.8l-3 2.3C5.1 19.1 8.3 21.2 12 21.2z"
      />
      <path
        fill="#FBBC05"
        d="M6.9 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8L3.9 7.9C3.3 9.1 3 10.5 3 12s.3 2.9.9 4.1l3-2.3z"
      />
      <path
        fill="#34A853"
        d="M3.9 7.4l3 2.2C7.7 7.6 9.7 6.2 12 6.2c1.8 0 3 .7 3.7 1.4l2.5-2.4C16.8 3.8 14.6 2.8 12 2.8 8.3 2.8 5.1 4.9 3.9 7.4z"
      />
    </svg>
  );
}
