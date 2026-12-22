import { apiFetch, toQuery } from "@/lib/api/client";
import type {
  BillPolicy,
  GroupTableDetail,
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

  getById(tableId: string, params: { lat?: number; lng?: number } = {}) {
    return apiFetch<GroupTableDetail>(`/tables/${tableId}${toQuery(params)}`);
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
    meetAt?: string;
  }) {
    return apiFetch<GroupTableListItem & { id: string }>("/tables", {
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
