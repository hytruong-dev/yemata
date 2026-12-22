"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ChatComposer } from "@/components/organisms/chat-chrome";
import { MatchSafetyMenu } from "@/components/organisms/match-safety-menu";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { ApiError, chatApi } from "@/lib/api";
import { isFaceKycAbortError, isFaceKycGateError } from "@/lib/kyc-messages";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";
import { useAppChrome } from "@/components/templates/app-shell";

export function ConnectMatchView({
  matchId,
  partnerName,
  partnerAvatar,
  partnerId,
  onSent,
}: {
  matchId: string;
  partnerName: string;
  partnerAvatar?: string | null;
  partnerId?: string | null;
  onSent?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { ensureFaceKyc } = useFaceKycGate();
  const { setHideNav } = useAppChrome();
  const [draft, setDraft] = React.useState("");
  const firstName = partnerName.split(" ")[0] || partnerName;

  React.useEffect(() => {
    setHideNav(true);
    return () => setHideNav(false);
  }, [setHideNav]);

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để nhắn tin");
      try {
        return await chatApi.send(matchId, {
          roomType: "match",
          msgType: "text",
          content,
        });
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const retried = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!retried) throw error;
        return chatApi.send(matchId, {
          roomType: "match",
          msgType: "text",
          content,
        });
      }
    },
    onSuccess: () => {
      setDraft("");
      void queryClient.invalidateQueries({ queryKey: ["messages", matchId] });
      onSent?.();
    },
    onError: (error) => {
      if (isFaceKycAbortError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Gửi tin nhắn thất bại",
      );
    },
  });

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sendMutation.isPending) return;
    sendMutation.mutate(trimmed);
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#050B18] px-5 pt-5 text-white">
      <p className="text-[28px] font-black tracking-tight">YÊMATA</p>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          aria-label="Quay lại"
          onClick={() => router.push("/chat")}
          className="flex size-10 items-center justify-center text-white"
        >
          <ArrowLeft className="size-6" />
        </button>
        <Avatar className="size-12">
          <AvatarImage
            src={partnerAvatar || DEMO_MEDIA.avatars.minhAnh}
            alt={partnerName}
          />
          <AvatarFallback className="bg-[#13223D] text-xs font-bold">
            {partnerName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="text-[18px] font-extrabold">{partnerName}</p>
          <p className="text-[14px] font-medium text-[#2DD4EE]">Đã kết nối</p>
        </div>
        <MatchSafetyMenu
          matchId={matchId}
          partnerId={partnerId}
          partnerName={partnerName}
          canReview={false}
        />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button
          type="button"
          onClick={() => router.push(`/match?matchId=${matchId}`)}
          className="h-12 rounded-2xl bg-[#2DD4EE] text-[16px] font-extrabold text-black hover:bg-[#38BDF8]"
        >
          Chọn quán
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={sendMutation.isPending}
          onClick={() => send(`Chào ${firstName}`)}
          className="h-12 rounded-2xl bg-[#1B2A40] text-[16px] font-bold text-white hover:bg-[#24344C]"
        >
          Chào {firstName}
        </Button>
      </div>

      <div className="mt-auto mb-5">
        <ChatComposer
          draft={draft}
          onDraftChange={setDraft}
          onSend={() => send(draft)}
          sending={sendMutation.isPending}
        />
      </div>
    </div>
  );
}
