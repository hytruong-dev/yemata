"use client";

import { useSearchParams } from "next/navigation";
import { BillSplitView } from "@/components/organisms/bill-split-view";
import { ChatInboxView } from "@/components/organisms/chat-inbox-view";
import { MatchChatView } from "@/components/organisms/match-chat-view";
import { TableGroupChatView } from "@/components/organisms/table-group-chat-view";

export function ChatVietQrView() {
  const searchParams = useSearchParams();
  const tableId = searchParams.get("tableId") || "";
  const matchId = searchParams.get("matchId") || "";
  const panel = searchParams.get("panel");
  const billPanel = panel === "split" || panel === "qr" ? panel : null;

  if (tableId && billPanel) {
    return <BillSplitView roomId={tableId} roomType="table" panel={billPanel} />;
  }
  if (matchId && billPanel) {
    return <BillSplitView roomId={matchId} roomType="match" panel={billPanel} />;
  }
  if (tableId) {
    return <TableGroupChatView tableId={tableId} />;
  }
  if (matchId) {
    return <MatchChatView matchId={matchId} />;
  }
  return <ChatInboxView />;
}
