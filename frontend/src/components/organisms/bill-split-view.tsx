"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHideChatNav } from "@/components/organisms/chat-chrome";
import {
  formatVnd,
  maskAccountTail,
  parseVndInput,
} from "@/lib/chat-format";
import { loadSavedPayout, savePayout } from "@/lib/payout-storage";
import { buildVietQrUrl, equalPerPersonVnd } from "@/lib/vietqr";
import {
  ApiError,
  chatApi,
  matchesApi,
  tablesApi,
  type ChatMessage,
  type RoomType,
} from "@/lib/api";
import { isFaceKycAbortError, isFaceKycGateError } from "@/lib/kyc-messages";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

interface BillDraft {
  totalAmountVnd: number;
  participantCount: number;
  perPersonVnd: number;
  bankId: string;
  accountNumber: string;
  accountName: string;
  recipientName: string;
  vietQrUrl: string;
}

function draftKey(roomType: RoomType, roomId: string) {
  return `yemata.billDraft:v1:${roomType}:${roomId}`;
}

function readDraft(roomType: RoomType, roomId: string): BillDraft | null {
  try {
    const raw = sessionStorage.getItem(draftKey(roomType, roomId));
    return raw ? (JSON.parse(raw) as BillDraft) : null;
  } catch {
    return null;
  }
}

function writeDraft(roomType: RoomType, roomId: string, draft: BillDraft) {
  try {
    sessionStorage.setItem(draftKey(roomType, roomId), JSON.stringify(draft));
  } catch {
    // ignore
  }
}

function latestBillFromHistory(messages: ChatMessage[]): BillDraft | null {
  const last = [...messages].reverse().find((msg) => msg.msgType === "bill_split");
  if (!last) return null;
  const meta = last.metadata ?? {};
  const accountNumber = String(meta.accountNumber ?? "");
  const bankId = String(meta.bankId ?? "");
  const accountName = String(meta.accountName ?? "");
  const perPersonVnd = Number(meta.perPersonVnd ?? 0);
  const vietQrUrl = String(meta.vietQrUrl ?? "");
  if (!accountNumber || !bankId || !vietQrUrl) return null;
  return {
    totalAmountVnd: Number(meta.totalAmountVnd ?? 0),
    participantCount: Number(meta.participantCount ?? 2),
    perPersonVnd,
    bankId,
    accountNumber,
    accountName,
    recipientName: accountName,
    vietQrUrl,
  };
}

export function BillSplitView({
  roomId,
  roomType,
  panel,
}: {
  roomId: string;
  roomType: RoomType;
  panel: "split" | "qr";
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { ensureFaceKyc } = useFaceKycGate();
  useHideChatNav();

  const threadHref =
    roomType === "table"
      ? `/chat?tableId=${roomId}`
      : `/chat?matchId=${roomId}`;

  const matchQuery = useQuery({
    queryKey: ["matches"],
    enabled: roomType === "match",
    queryFn: () => matchesApi.list(),
  });

  const tableQuery = useQuery({
    queryKey: ["tables", roomId],
    enabled: roomType === "table",
    queryFn: () => tablesApi.getById(roomId),
  });

  const historyQuery = useQuery({
    queryKey:
      roomType === "table" ? ["messages", "table", roomId] : ["messages", roomId],
    queryFn: () => chatApi.history(roomId, { roomType, limit: 50 }),
  });

  const match = (matchQuery.data ?? []).find((item) => item.id === roomId);
  const table = tableQuery.data;
  const recipientName =
    roomType === "table"
      ? table?.host.displayName || "Chủ bàn"
      : match?.partner.displayName || "Đối phương";

  const defaultCount =
    roomType === "table"
      ? Math.min(20, Math.max(2, table?.members.length || 2))
      : 2;

  const [totalRaw, setTotalRaw] = React.useState("");
  const [participantCount, setParticipantCount] = React.useState(defaultCount);
  const [bankId, setBankId] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [accountName, setAccountName] = React.useState("");
  const [savedPayout, setSavedPayout] = React.useState<ReturnType<
    typeof loadSavedPayout
  >>(null);
  const [qrDraft, setQrDraft] = React.useState<BillDraft | null>(null);

  React.useEffect(() => {
    const payout = loadSavedPayout(user?.id);
    setSavedPayout(payout);
    if (!payout) return;
    setBankId((current) => current || payout.bankId);
    setAccountNumber((current) => current || payout.accountNumber);
    setAccountName((current) => current || payout.accountName);
  }, [user?.id]);

  React.useEffect(() => {
    setParticipantCount(defaultCount);
  }, [defaultCount]);

  React.useEffect(() => {
    if (table?.estimatedBillVnd && !totalRaw) {
      setTotalRaw(String(table.estimatedBillVnd));
    }
  }, [table?.estimatedBillVnd, totalRaw]);

  React.useEffect(() => {
    if (savedPayout?.accountName) return;
    if (recipientName && recipientName !== "Chủ bàn" && recipientName !== "Đối phương") {
      setAccountName((current) =>
        !current || current === "Chủ bàn" || current === "Đối phương"
          ? recipientName
          : current,
      );
    }
  }, [recipientName, savedPayout?.accountName]);

  React.useEffect(() => {
    if (panel !== "qr") return;
    const stored = readDraft(roomType, roomId);
    if (stored) {
      setQrDraft(stored);
      return;
    }
    const fromHistory = latestBillFromHistory(historyQuery.data ?? []);
    if (fromHistory) setQrDraft(fromHistory);
  }, [panel, roomType, roomId, historyQuery.data]);

  const totalAmountVnd = parseVndInput(totalRaw);
  const perPersonVnd = equalPerPersonVnd(totalAmountVnd, participantCount);
  const hasPayout =
    bankId.trim().length >= 2 &&
    /^[0-9A-Za-z]{4,30}$/.test(accountNumber.trim()) &&
    accountName.trim().length >= 2;

  const sendMutation = useMutation({
    mutationFn: async () => {
      if (!qrDraft) throw new Error("Chưa có mã QR");
      const ok = await ensureFaceKyc();
      if (!ok) throw new Error("Cần xác thực khuôn mặt để gửi VietQR");
      const body = {
        roomType,
        totalAmountVnd: qrDraft.totalAmountVnd,
        participantCount: qrDraft.participantCount,
        bankId: qrDraft.bankId,
        accountNumber: qrDraft.accountNumber,
        accountName: qrDraft.accountName,
        description: `YEMATA ${roomId.slice(0, 6)}`,
      };
      try {
        return await chatApi.billSplit(roomId, body);
      } catch (error) {
        if (!isFaceKycGateError(error)) throw error;
        const retried = await ensureFaceKyc({
          force: true,
          message: error.message,
        });
        if (!retried) throw error;
        return chatApi.billSplit(roomId, body);
      }
    },
    onSuccess: (result) => {
      const key =
        roomType === "table"
          ? ["messages", "table", roomId]
          : ["messages", roomId];
      queryClient.setQueryData<ChatMessage[]>(key, (prev = []) => [
        ...prev,
        result.message,
      ]);
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast.success(
        roomType === "table" ? "Đã gửi vào nhóm" : "Đã gửi VietQR",
      );
      router.push(threadHref);
    },
    onError: (error) => {
      if (isFaceKycAbortError(error)) return;
      toast.error(
        error instanceof ApiError ? error.message : "Không gửi được VietQR",
      );
    },
  });

  const goBack = () => {
    if (panel === "qr") {
      router.push(
        roomType === "table"
          ? `/chat?tableId=${roomId}&panel=split`
          : `/chat?matchId=${roomId}&panel=split`,
      );
      return;
    }
    router.push(threadHref);
  };

  if (panel === "qr") {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#050B18] px-5 pb-8 pt-5 text-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Quay lại"
            onClick={goBack}
            className="flex size-10 items-center justify-center text-white"
          >
            <ArrowLeft className="size-6" />
          </button>
          <p className="text-[15px] font-medium tracking-wide">YÊMATA</p>
        </div>
        <h1 className="mt-8 text-[40px] font-extrabold leading-none">VietQR</h1>
        {qrDraft ? (
          <>
            <p className="mt-4 text-[40px] font-extrabold tracking-tight">
              {formatVnd(qrDraft.perPersonVnd)}
            </p>
            <div className="mt-8 flex justify-center">
              <img
                src={qrDraft.vietQrUrl}
                alt="Mã VietQR"
                className="size-[240px] bg-white p-2"
              />
            </div>
            <p className="mt-5 text-center text-[15px] text-[#94A3B8]">
              {qrDraft.recipientName} · {qrDraft.bankId.toUpperCase()} ·{" "}
              {maskAccountTail(qrDraft.accountNumber)}
            </p>
          </>
        ) : (
          <p className="mt-8 text-sm text-[#94A3B8]">
            Chưa có mã QR. Hãy tạo lại từ màn chia tiền.
          </p>
        )}
        <div className="mt-auto pt-8">
          <Button
            type="button"
            disabled={!qrDraft || sendMutation.isPending}
            onClick={() => sendMutation.mutate()}
            className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[17px] font-bold text-black hover:bg-[#2DD4EE]/90"
          >
            {roomType === "table" ? "Gửi vào nhóm" : "Gửi"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#050B18] px-5 pb-8 pt-5 text-white">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Quay lại"
          onClick={goBack}
          className="flex size-10 items-center justify-center text-white"
        >
          <ArrowLeft className="size-6" />
        </button>
        <p className="text-[15px] font-medium tracking-wide">YÊMATA</p>
      </div>

      <h1 className="mt-8 text-[40px] font-extrabold leading-none">Chia tiền</h1>

      <label className="mt-8 block">
        <span className="sr-only">Tổng bill</span>
        <div className="flex items-end gap-2">
          <Input
            inputMode="numeric"
            value={
              totalAmountVnd > 0
                ? `${totalAmountVnd.toLocaleString("vi-VN")} đ`
                : totalRaw
            }
            onChange={(event) => setTotalRaw(event.target.value)}
            placeholder="0 đ"
            className="h-auto border-0 bg-transparent px-0 text-[40px] font-extrabold tracking-tight text-white shadow-none placeholder:text-[#334155] focus-visible:ring-0"
          />
        </div>
      </label>

      <div className="mt-6 flex items-center justify-between rounded-2xl bg-[#122033] px-4 py-3">
        <button
          type="button"
          aria-label="Giảm số người"
          onClick={() => setParticipantCount((n) => Math.max(2, n - 1))}
          className="flex size-10 items-center justify-center text-[24px]"
        >
          −
        </button>
        <span className="text-[18px] font-semibold">{participantCount} người</span>
        <button
          type="button"
          aria-label="Tăng số người"
          onClick={() => setParticipantCount((n) => Math.min(20, n + 1))}
          className="flex size-10 items-center justify-center text-[24px]"
        >
          +
        </button>
      </div>

      <p className="mt-3 text-[16px] text-[#94A3B8]">
        {totalAmountVnd > 0 ? `${formatVnd(perPersonVnd)} / người` : "— / người"}
      </p>

      <p className="mt-8 text-[16px]">
        <span className="text-[#94A3B8]">Nhận tiền</span>{" "}
        <span className="font-semibold">
          {recipientName}
          {accountNumber ? ` · ${maskAccountTail(accountNumber)}` : ""}
        </span>
      </p>

      {!savedPayout || !hasPayout ? (
        <div className="mt-4 flex flex-col gap-3">
          <Input
            value={bankId}
            onChange={(event) => setBankId(event.target.value.toUpperCase())}
            placeholder="Ngân hàng (MB, VCB...)"
            className="h-11 rounded-2xl border-white/10 bg-[#0B1628] text-sm text-white"
          />
          <Input
            value={accountNumber}
            onChange={(event) => setAccountNumber(event.target.value)}
            placeholder="Số tài khoản người nhận"
            className="h-11 rounded-2xl border-white/10 bg-[#0B1628] text-sm text-white"
          />
          <Input
            value={accountName}
            onChange={(event) => setAccountName(event.target.value)}
            placeholder="Tên chủ tài khoản"
            className="h-11 rounded-2xl border-white/10 bg-[#0B1628] text-sm text-white"
          />
        </div>
      ) : null}

      <div className="mt-auto pt-8">
        <Button
          type="button"
          disabled={totalAmountVnd < 1000 || !hasPayout}
          onClick={() => {
            if (!user?.id) return;
            const payout = {
              bankId: bankId.trim().toUpperCase(),
              accountNumber: accountNumber.trim(),
              accountName: accountName.trim(),
            };
            savePayout(user.id, payout);
            const next: BillDraft = {
              totalAmountVnd,
              participantCount,
              perPersonVnd,
              ...payout,
              recipientName,
              vietQrUrl: buildVietQrUrl({
                ...payout,
                amountVnd: perPersonVnd,
                description: `YEMATA ${roomId.slice(0, 6)}`,
              }),
            };
            writeDraft(roomType, roomId, next);
            router.push(
              roomType === "table"
                ? `/chat?tableId=${roomId}&panel=qr`
                : `/chat?matchId=${roomId}&panel=qr`,
            );
          }}
          className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[17px] font-bold text-black hover:bg-[#2DD4EE]/90"
        >
          Tạo mã QR
        </Button>
      </div>
    </div>
  );
}
