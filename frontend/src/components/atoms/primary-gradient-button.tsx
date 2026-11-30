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
        "h-11 rounded-xl border border-[#38BDF8]/50 bg-gradient-to-r from-[#2563EB] via-[#3B82F6] to-[#0EA5E9] font-semibold text-[#F8FAFC] shadow-[0_0_26px_rgba(56,189,248,0.45)] transition-all hover:brightness-110 active:scale-[0.99]",
        className,
      )}
      {...props}
    >
      {children}
    </Button>
  );
}
