import { apiFetch, toQuery } from "@/lib/api/client";
import type {
  BillSplitResponse,
  ChatMessage,
  ConversationInboxItem,
  ConversationInboxResponse,
  MsgType,
  RoomType,
  UnreadSummary,
} from "@/lib/api/types";

export const chatApi = {
  listConversations() {
    return apiFetch<ConversationInboxResponse | ConversationInboxItem[]>(
      "/conversations",
    ).then((data) =>
      Array.isArray(data) ? data : (data.conversations ?? []),
    );
  },

  unreadSummary() {
    return apiFetch<UnreadSummary>("/conversations/unread-summary");
  },

  markRead(conversationId: string, roomType: RoomType = "match") {
    return apiFetch(`/conversations/${conversationId}/read${toQuery({ roomType })}`, {
      method: "POST",
      body: {},
    });
  },

  history(
    conversationId: string,
    params: { roomType?: RoomType; limit?: number } = {},
  ) {
    return apiFetch<
      { messages: ChatMessage[] } | ChatMessage[]
    >(
      `/conversations/${conversationId}/messages${toQuery(params)}`,
    ).then((data) => (Array.isArray(data) ? data : data.messages ?? []));
  },

  send(
    conversationId: string,
    body: {
      roomType?: RoomType;
      msgType?: MsgType;
      content: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    return apiFetch<ChatMessage>(
      `/conversations/${conversationId}/messages`,
      {
        method: "POST",
        body,
      },
    );
  },

  billSplit(
    conversationId: string,
    body: {
      roomType?: RoomType;
      totalAmountVnd: number;
      participantCount: number;
      customSharesVnd?: { label: string; amountVnd: number }[];
      bankId: string;
      accountNumber: string;
      accountName: string;
      description?: string;
    },
  ) {
    return apiFetch<BillSplitResponse>(
      `/conversations/${conversationId}/bill-split`,
      {
        method: "POST",
        body,
      },
    );
  },
};
