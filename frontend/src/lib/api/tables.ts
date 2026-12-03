import { apiFetch, toQuery } from "@/lib/api/client";
import type {
  BillPolicy,
  GroupTableListItem,
  TableJoinRequestItem,
  VibeCategory,
} from "@/lib/api/types";

export const tablesApi = {
  list(params: { lat?: number; lng?: number; radius?: number } = {}) {
    return apiFetch<{ tables: GroupTableListItem[] } | GroupTableListItem[]>(
      `/tables${toQuery(params)}`,
    ).then((data) => (Array.isArray(data) ? data : data.tables ?? []));
  },

  create(body: {
    title: string;
    venueNameCustom: string;
    lat: number;
    lng: number;
    maxSlots: number;
    venueId?: string;
    venueAddress?: string;
    tableNumber?: string;
    vibeCategory?: VibeCategory;
    billPolicy?: BillPolicy;
    currentMembers?: number;
    estimatedBillVnd?: number;
    description?: string;
  }) {
    return apiFetch<GroupTableListItem>("/tables", {
      method: "POST",
      body,
    });
  },

  requestJoin(tableId: string, note?: string) {
    return apiFetch<{ id: string; status: string }>(
      `/tables/${tableId}/requests`,
      {
        method: "POST",
        body: note ? { note } : {},
      },
    );
  },

  listRequests(tableId: string) {
    return apiFetch<
      { requests: TableJoinRequestItem[] } | TableJoinRequestItem[]
    >(`/tables/${tableId}/requests`).then((data) =>
      Array.isArray(data) ? data : data.requests ?? [],
    );
  },

  decideRequest(
    tableId: string,
    reqId: string,
    status: "approved" | "rejected",
  ) {
    return apiFetch(`/tables/${tableId}/requests/${reqId}`, {
      method: "PATCH",
      body: { status },
    });
  },
};
