import { Ban } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

export function LegalComplianceBanner({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <Alert
      className={cn(
        "border-[#1E3A5F] bg-gradient-to-r from-[#0F1D36] to-[#13284D] text-[#F8FAFC]",
        compact ? "px-3.5 py-2.5" : "px-4 py-3",
        className,
      )}
    >
      <Ban className="size-4 text-red-400" />
      <AlertDescription className="text-xs font-medium text-[#E2E8F0]">
        Đã uống rượu, bia —{" "}
        <span className="font-bold text-[#38BDF8]">Không lái xe</span>
      </AlertDescription>
    </Alert>
  );
}
