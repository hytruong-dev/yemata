"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppChrome } from "@/components/templates/app-shell";

export function useHideTableNav() {
  const { setHideNav } = useAppChrome();
  React.useEffect(() => {
    setHideNav(true);
    return () => setHideNav(false);
  }, [setHideNav]);
}

export function TableScreenHeader({
  backHref = "/tables",
}: {
  backHref?: string;
}) {
  const router = useRouter();
  return (
    <div className="mb-5 flex items-center gap-3">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Quay lại"
        onClick={() => {
          if (typeof window !== "undefined" && window.history.length > 1) {
            router.back();
            return;
          }
          router.push(backHref);
        }}
        className="size-9 text-white hover:bg-white/10"
      >
        <ArrowLeft className="size-5" />
      </Button>
      <p className="text-[15px] font-medium tracking-wide text-white">YÊMATA</p>
    </div>
  );
}

export function TablesCtaButton({
  children,
  disabled,
  onClick,
  type = "button",
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  return (
    <Button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[17px] font-bold text-black hover:bg-[#2DD4EE]/90"
    >
      {children}
    </Button>
  );
}
