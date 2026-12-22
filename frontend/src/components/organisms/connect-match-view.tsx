"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { ApiError, chatApi } from "@/lib/api";
import { isFaceKycGateError } from "@/lib/kyc-messages";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";
import { useAppChrome } from "@/components/templates/app-shell";

export function ConnectMatchView({
  matchId,
  partnerName,
  partnerAvatar,
  onSent,
}: {
  matchId: string;
  partnerName: string;
  partnerAvatar?: string | null;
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
      if (isFaceKycGateError(error)) return;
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
          onClick={() => router.push("/discover")}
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

      <form
        className="mt-auto mb-5 flex items-center gap-2 rounded-2xl bg-[#122033] px-3 py-2"
        onSubmit={(event) => {
          event.preventDefault();
          send(draft);
        }}
      >
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Nhắn tin"
          className="h-11 border-0 bg-transparent text-[15px] text-white shadow-none placeholder:text-[#94A3B8] focus-visible:ring-0"
        />
        <Button
          type="submit"
          size="icon"
          variant="ghost"
          aria-label="Gửi tin nhắn"
          disabled={sendMutation.isPending}
          className="size-10 text-[#2DD4EE] hover:bg-transparent hover:text-[#2DD4EE]"
        >
          <Send className="size-5" />
        </Button>
      </form>
    </div>
  );
}
