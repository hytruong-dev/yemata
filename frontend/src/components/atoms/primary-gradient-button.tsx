import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PrimaryGradientButton({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      className={cn(
        "h-11 rounded-xl border border-[#38BDF8]/40 bg-gradient-to-r from-[#1E40AF] via-[#2563EB] to-[#38BDF8] font-semibold text-[#F8FAFC] shadow-[0_10px_28px_rgba(37,99,235,0.5)] transition-all hover:brightness-110 active:scale-[0.99]",
        className,
      )}
      {...props}
    >
      {children}
    </Button>
  );
}
