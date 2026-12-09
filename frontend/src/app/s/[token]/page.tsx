"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Check, Home, MapPin, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KycBadge, ZomateLogo } from "@/components/atoms";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { ApiError, safetyApi } from "@/lib/api";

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
    (typeof data?.ownerName === "string" && data.ownerName) || null;
  const companionName =
    (typeof data?.companionName === "string" && data.companionName) ||
    (typeof data?.companion?.partnerName === "string" &&
      data.companion.partnerName) ||
    (typeof data?.displayName === "string" && data.displayName) ||
    "Bạn nhậu";
  const venueName =
    (typeof data?.venueName === "string" && data.venueName) ||
    "Quán đang cập nhật";
  const venueAddress =
    (typeof data?.venueAddress === "string" && data.venueAddress) || "";
  const avatarUrl =
    (typeof data?.companionAvatarUrl === "string" &&
      data.companionAvatarUrl) ||
    (typeof data?.companion?.partnerAvatar === "string" &&
      data.companion.partnerAvatar) ||
    DEMO_MEDIA.avatars.minhAnh;
  const kycVerified = Boolean(
    data?.companionKycVerified ?? data?.companion?.partnerKycVerified,
  );
  const trustScore =
    typeof data?.companionTrustScore === "number"
      ? data.companionTrustScore
      : typeof data?.companion?.partnerTrustScore === "number"
        ? data.companion.partnerTrustScore
        : null;
  const checkedIn =
    Boolean(data?.checkedIn) || data?.status === "checked_in";
  const checkInAt =
    (typeof data?.checkInAt === "string" && data.checkInAt) ||
    (typeof data?.checkedInAt === "string" && data.checkedInAt) ||
    null;
  const scheduledTime =
    typeof data?.scheduledTime === "string" ? data.scheduledTime : null;
  const expiresAt =
    typeof data?.expiresAt === "string" ? data.expiresAt : null;
  const legalWarning =
    (typeof data?.legalWarning === "string" && data.legalWarning) ||
    "Chỉ chia sẻ với người thân tin cậy. Link hết hạn sau 12 giờ.";

  return (
    <div className="min-h-dvh bg-[#050D1E] px-4 py-8 text-[#F8FAFC]">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <div className="flex items-center justify-between">
          <ZomateLogo size="sm" showIcon />
          <Badge className="zomate-glass rounded-full px-3 py-1 text-xs font-bold">
            <ShieldCheck className="size-3.5 text-[#38BDF8]" />
            An toàn
          </Badge>
        </div>

        <Card className="zomate-glass rounded-2xl border-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-extrabold text-[#F8FAFC]">
              Hành trình đang chia sẻ
            </CardTitle>
            <p className="text-xs text-[#94A3B8]">
              {ownerName
                ? `${ownerName} đang chia sẻ trạng thái về nhà an toàn.`
                : "Người thân có thể theo dõi trạng thái về nhà an toàn."}
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {shareQuery.isLoading ? (
              <p className="text-sm text-[#94A3B8]">Đang tải thông tin...</p>
            ) : null}

            {shareQuery.isError ? (
              <p className="text-sm text-red-400">
                {shareQuery.error instanceof ApiError
                  ? shareQuery.error.message
                  : "Link không tồn tại hoặc đã hết hạn."}
              </p>
            ) : null}

            {data ? (
              <>
                <div className="flex items-center gap-3 rounded-xl border border-[#1E3A6E] bg-[#071124]/70 p-3">
                  <Avatar className="size-12 border border-[#38BDF8]/40">
                    <AvatarImage
                      src={avatarUrl}
                      alt={companionName}
                      className="object-cover"
                    />
                    <AvatarFallback className="bg-[#13223D] text-xs font-bold">
                      {companionName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{companionName}</span>
                      {kycVerified ? <KycBadge label="KYC ✓" /> : null}
                    </div>
                    <span className="text-xs text-[#94A3B8]">
                      {checkedIn
                        ? "Đã check-in về nhà"
                        : "Đang trên đường / tại quán"}
                      {trustScore !== null ? ` · Trust ${trustScore}` : ""}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-[#1E3A6E] bg-[#071530] p-3.5">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold">
                    <MapPin className="size-4 text-[#38BDF8]" />
                    {venueName}
                  </span>
                  {venueAddress ? (
                    <span className="text-xs text-[#94A3B8]">{venueAddress}</span>
                  ) : null}
                  {scheduledTime ? (
                    <span className="text-[11px] text-[#64748B]">
                      Giờ hẹn:{" "}
                      {new Date(scheduledTime).toLocaleString("vi-VN")}
                    </span>
                  ) : null}
                </div>

                <div
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold ${
                    checkedIn
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-[#2563EB]/20 text-[#38BDF8]"
                  }`}
                >
                  {checkedIn ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Home className="size-3.5" />
                  )}
                  {checkedIn ? "Đã về nhà an toàn" : "Chưa check-in về nhà"}
                </div>

                {checkedIn && checkInAt ? (
                  <p className="text-[11px] text-[#64748B]">
                    Check-in: {new Date(checkInAt).toLocaleString("vi-VN")}
                  </p>
                ) : null}

                {expiresAt ? (
                  <p className="text-[11px] text-[#64748B]">
                    Hết hạn: {new Date(expiresAt).toLocaleString("vi-VN")}
                  </p>
                ) : null}

                <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                  {legalWarning}
                </p>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
