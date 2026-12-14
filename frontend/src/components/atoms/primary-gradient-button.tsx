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
        "h-11 rounded-xl border border-[#00D4FF]/35 bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#00D4FF] font-semibold text-white shadow-[0_10px_28px_rgba(37,99,235,0.55)] transition-all hover:brightness-110 active:scale-[0.99]",
        className,
      )}
      {...props}
    >
      {children}
    </Button>
  );
}
