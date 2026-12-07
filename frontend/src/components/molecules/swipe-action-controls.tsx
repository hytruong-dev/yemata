import { Heart, RotateCcw, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SwipeActionControls({
  onRewind,
  onPass,
  onSuperInvite,
  onLike,
  rewindDisabled,
  actionsDisabled,
}: {
  onRewind?: () => void;
  onPass?: () => void;
  onSuperInvite?: () => void;
  onLike?: () => void;
  rewindDisabled?: boolean;
  actionsDisabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-center gap-4">
      <Button
        type="button"
        size="icon"
        variant="outline"
        onClick={onRewind}
        disabled={rewindDisabled}
        aria-label="Quay lại thẻ trước"
        className="size-13 rounded-full border-[#2563EB]/60 bg-[#0F1D36] text-[#F8FAFC] hover:border-[#38BDF8] disabled:opacity-40"
      >
        <RotateCcw className="size-5" />
      </Button>

      <Button
        type="button"
        size="icon"
        variant="outline"
        onClick={onPass}
        disabled={actionsDisabled}
        aria-label="Bỏ qua"
        className="size-14 rounded-full border-[#2563EB]/60 bg-[#0F1D36] text-[#F8FAFC] hover:border-red-400 hover:text-red-400 disabled:opacity-40"
      >
        <X className="size-6" />
      </Button>

      <Button
        type="button"
        size="icon"
        variant="outline"
        onClick={onSuperInvite}
        disabled={actionsDisabled}
        aria-label="Mời ưu tiên"
        className="size-14 rounded-full border-[#F59E0B] bg-[#0F1D36] text-[#F59E0B] shadow-[0_0_22px_rgba(245,158,11,0.35)] hover:bg-[#13223D] disabled:opacity-40"
      >
        <Star className="size-6 fill-[#F59E0B]" />
      </Button>

      <Button
        type="button"
        size="icon"
        variant="outline"
        onClick={onLike}
        disabled={actionsDisabled}
        aria-label="Thích"
        className="size-14 rounded-full border-pink-500/70 bg-[#0F1D36] text-pink-500 shadow-[0_0_22px_rgba(236,72,153,0.3)] hover:bg-pink-500/15 disabled:opacity-40"
      >
        <Heart className="size-6 fill-pink-500" />
      </Button>
    </div>
  );
}
