"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ApiError, safetyApi } from "@/lib/api";
import { tableCoverForVibe } from "@/lib/discover-format";
import {
  firstNameOf,
  formatLinkExpiry,
  formatShareWhenDistrict,
} from "@/lib/safety-format";
import type { VibeCategory } from "@/lib/api/types";

export default function PublicSharePage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";

  const shareQuery = useQuery({
    queryKey: ["safety", "public-share", token],
    enabled: Boolean(token),
    queryFn: () => safetyApi.getPublicShare(token),
    retry: false,
  });

  const data = shareQuery.data;
  const ownerName =
    (typeof data?.ownerName === "string" && data.ownerName) || "bạn";
  const companionName =
    (typeof data?.companionName === "string" && data.companionName) ||
    (typeof data?.companion?.partnerName === "string" &&
      data.companion.partnerName) ||
    "";
  const venueName =
    (typeof data?.venueName === "string" && data.venueName) ||
    "Quán đang cập nhật";
  const district =
    typeof data?.venueDistrict === "string" ? data.venueDistrict : null;
  const vibe = (data?.vibeCategory as VibeCategory | null) ?? null;
  const scheduledTime =
    typeof data?.scheduledTime === "string" ? data.scheduledTime : null;
  const expiresAt =
    typeof data?.expiresAt === "string" ? data.expiresAt : null;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#050B18] px-5 pb-10 pt-8 text-white">
      <p className="text-[22px] font-black tracking-tight">YÊMATA</p>
      <h1 className="mt-8 text-[34px] font-black leading-tight">
        Cuộc hẹn của {firstNameOf(ownerName)}
      </h1>

      {shareQuery.isLoading ? (
        <p className="mt-8 text-sm text-[#94A3B8]">Đang tải thông tin...</p>
      ) : null}

      {shareQuery.isError ? (
        <p className="mt-8 text-[16px] leading-relaxed text-[#94A3B8]">
          {shareQuery.error instanceof ApiError
            ? shareQuery.error.message
            : "Link không tồn tại hoặc đã hết hạn."}
        </p>
      ) : null}

      {data ? (
        <div className="mt-7">
          <img
            src={tableCoverForVibe(vibe)}
            alt=""
            className="h-[210px] w-full rounded-[22px] object-cover"
          />
          <p className="mt-5 text-[28px] font-black">{venueName}</p>
          <p className="mt-2 text-[16px] text-[#94A3B8]">
            {formatShareWhenDistrict(scheduledTime, district)}
          </p>
          {companionName ? (
            <p className="mt-4 text-[18px] font-medium">Đi cùng {companionName}</p>
          ) : null}
          <p className="mt-3 text-[15px] text-[#94A3B8]">
            {formatLinkExpiry(expiresAt)}
          </p>
        </div>
      ) : null}
    </div>
  );
}
