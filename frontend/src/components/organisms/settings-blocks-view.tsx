"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ApiError, safetyApi } from "@/lib/api";
import { DEMO_MEDIA } from "@/lib/demo-media";
import {
  SettingsBackButton,
  SettingsScreen,
  SettingsWordmark,
} from "./settings-chrome";

export function SettingsBlocksView() {
  const queryClient = useQueryClient();
  const blocksQuery = useQuery({
    queryKey: ["safety", "blocks"],
    queryFn: () => safetyApi.listBlocks(),
  });

  const unblockMutation = useMutation({
    mutationFn: (blockedUserId: string) => safetyApi.unblockUser(blockedUserId),
    onSuccess: () => {
      toast.success("Đã bỏ chặn");
      void queryClient.invalidateQueries({ queryKey: ["safety", "blocks"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không bỏ chặn được",
      );
    },
  });

  const blocks = blocksQuery.data ?? [];

  return (
    <SettingsScreen>
      <div className="flex items-center justify-between">
        <SettingsBackButton href="/settings/account" />
        <SettingsWordmark />
      </div>
      <h1 className="mt-6 text-[34px] font-black leading-tight">Đã chặn</h1>

      {blocksQuery.isLoading ? (
        <p className="mt-8 text-[15px] text-[#94A3B8]">Đang tải danh sách...</p>
      ) : blocksQuery.isError ? (
        <p className="mt-8 text-[15px] text-red-300">
          {blocksQuery.error instanceof ApiError
            ? blocksQuery.error.message
            : "Không tải được danh sách đã chặn."}
        </p>
      ) : blocks.length === 0 ? (
        <p className="mt-8 text-[15px] text-[#94A3B8]">
          Bạn chưa chặn ai.
        </p>
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {blocks.map((item) => (
            <li
              key={item.blockedUserId}
              className="flex items-center justify-between gap-3"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Avatar className="size-12 after:border-0">
                  <AvatarImage
                    src={item.avatarUrl || DEMO_MEDIA.avatars.minhAnh}
                    alt={item.displayName}
                  />
                  <AvatarFallback className="bg-[#122033] text-white">
                    {item.displayName.slice(0, 1)}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate text-[16px] font-semibold">
                  {item.displayName}
                </span>
              </span>
              <Button
                type="button"
                variant="ghost"
                disabled={unblockMutation.isPending}
                onClick={() => unblockMutation.mutate(item.blockedUserId)}
                className="h-10 rounded-xl px-3 text-[14px] font-semibold text-[#2DD4EE] hover:bg-white/5 hover:text-[#2DD4EE]"
              >
                Bỏ chặn
              </Button>
            </li>
          ))}
        </ul>
      )}
    </SettingsScreen>
  );
}
