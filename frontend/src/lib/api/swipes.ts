import { apiFetch } from "@/lib/api/client";
import type { SwipeAction, SwipeResponse } from "@/lib/api/types";

export const swipesApi = {
  create(body: {
    targetId: string;
    action: SwipeAction;
    inviteNote?: string;
  }) {
    return apiFetch<SwipeResponse>("/swipes", {
      method: "POST",
      body,
    });
  },

  rewind() {
    return apiFetch<{
      message?: string;
      target?: { userId: string; displayName?: string };
    }>("/swipes/rewind", { method: "POST" });
  },
};
