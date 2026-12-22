"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SettingsScreen({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#050B18] px-5 pb-8 pt-4 text-white",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SettingsBackButton({ href }: { href?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Quay lại"
      onClick={() => {
        if (href) {
          router.push(href);
          return;
        }
        router.back();
      }}
      className="flex size-10 items-center justify-start text-white"
    >
      <ArrowLeft className="size-6" />
    </button>
  );
}

export function SettingsWordmark() {
  return (
    <p className="text-[22px] font-black tracking-tight text-white">YÊMATA</p>
  );
}

export function SettingsListRow({
  href,
  label,
  value,
  onClick,
  danger,
}: {
  href?: string;
  label: string;
  value?: string;
  onClick?: () => void;
  danger?: boolean;
}) {
  const className = cn(
    "flex w-full items-center justify-between gap-3 py-4 text-left text-[17px] font-medium",
    danger ? "text-[#EF4444]" : "text-white",
  );
  const inner = (
    <>
      <span>{label}</span>
      <span className="flex items-center gap-2 text-[15px] font-normal text-[#94A3B8]">
        {value ? <span>{value}</span> : null}
        <ChevronRight className={cn("size-5", danger ? "text-[#EF4444]" : "text-[#94A3B8]")} />
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={className}>
      {inner}
    </button>
  );
}
