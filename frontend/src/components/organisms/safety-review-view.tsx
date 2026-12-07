"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Car,
  Check,
  Copy,
  Home,
  Info,
  Lock,
  Send,
  ShieldCheck,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  KycBadge,
  NoDrinkDriveSvg,
  PrimaryGradientButton,
} from "@/components/atoms";
import { RideHomeCard } from "@/components/molecules";
import { DEMO_MEDIA } from "@/lib/demo-media";
import { ApiError, matchesApi, safetyApi } from "@/lib/api";
import { env } from "@/lib/env";

const REVIEW_TAGS = [
  "Đúng giờ",
  "Vui vẻ",
  "Sòng phẳng",
  "Lịch sự",
  "Không ép uống",
];

export function SafetyReviewView() {
  const [sharing, setSharing] = React.useState(true);
  const [copied, setCopied] = React.useState(false);
  const [checkedIn, setCheckedIn] = React.useState(false);
  const [stars, setStars] = React.useState(5);
  const [selectedTags, setSelectedTags] = React.useState<string[]>([
    "Đúng giờ",
    "Vui vẻ",
    "Sòng phẳng",
  ]);
  const [note, setNote] = React.useState("");
  const [reviewSubmitted, setReviewSubmitted] = React.useState(false);
  const [shareUrl, setShareUrl] = React.useState("");
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportReason, setReportReason] = React.useState("harassment");
  const [reportDetails, setReportDetails] = React.useState("");
  const [blockUser, setBlockUser] = React.useState(true);

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    queryFn: () => matchesApi.list(),
  });

  const latestMatch = matchesQuery.data?.[0];
  const partner = latestMatch?.partner;
  const venueName = latestMatch?.venue?.name || "Quán gần đây";

  const rideQuery = useQuery({
    queryKey: ["safety", "ride-links"],
    queryFn: () => safetyApi.rideLinks(),
  });

  const shareMutation = useMutation({
    mutationFn: (checkInNow: boolean) =>
      safetyApi.createShareLink({
        matchId: latestMatch?.id,
        venueName: latestMatch?.venue?.name || venueName,
        venueAddress: latestMatch?.venue?.address || undefined,
        checkInNow,
      }),
    onSuccess: (data, checkInNow) => {
      const url =
        data.shareUrl ||
        `${env.appUrl}/s/${data.shareToken}`;
      setShareUrl(url);
      if (checkInNow) {
        setCheckedIn(true);
        toast.success("Đã check-in về nhà an toàn");
      } else {
        toast.success("Đã tạo link chia sẻ hành trình");
      }
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Không tạo được link an toàn",
      );
    },
  });

  React.useEffect(() => {
    if (sharing && !shareUrl && latestMatch?.id && !shareMutation.isPending) {
      shareMutation.mutate(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bootstrap once match loads
  }, [sharing, latestMatch?.id]);

  const reviewMutation = useMutation({
    mutationFn: () => {
      if (!latestMatch?.id) {
        throw new Error("Chưa có match để đánh giá");
      }
      return matchesApi.review(latestMatch.id, {
        didMeet: true,
        positiveBadges: selectedTags,
        negativeFlag: stars <= 2 ? note || "Trải nghiệm kém" : undefined,
      });
    },
    onSuccess: () => {
      setReviewSubmitted(true);
      toast.success("Đã gửi đánh giá");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không gửi được đánh giá",
      );
    },
  });

  const reportMutation = useMutation({
    mutationFn: () => {
      if (!partner?.id) {
        throw new Error("Chưa có người để báo cáo");
      }
      return safetyApi.report({
        reportedUserId: partner.id,
        matchId: latestMatch?.id,
        reason: reportReason,
        details: reportDetails.trim() || undefined,
        blockUser,
      });
    },
    onSuccess: () => {
      setReportOpen(false);
      setReportDetails("");
      toast.success(blockUser ? "Đã gửi báo cáo & chặn" : "Đã gửi báo cáo");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Không gửi được báo cáo",
      );
    },
  });

  const displayShare =
    shareUrl || `${env.appUrl.replace(/^https?:\/\//, "")}/trip/...`;

  const safetyPanel = (
    <div className="flex flex-col gap-4">
      <div className="zomate-neon-card flex items-center gap-3.5 rounded-2xl p-4">
        <NoDrinkDriveSvg className="size-12" />
        <div className="flex flex-col">
          <span className="text-sm font-bold text-[#F8FAFC]">
            Đã uống rượu, bia —
          </span>
          <span className="text-lg font-black text-[#38BDF8]">
            Không lái xe
          </span>
        </div>
      </div>

      <RideHomeCard links={rideQuery.data ?? shareMutation.data?.rideHailingLinks} />

      <Card className="zomate-glass rounded-2xl border-0">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <CardTitle className="text-sm font-extrabold text-[#F8FAFC]">
                Chia sẻ hành trình 12h
              </CardTitle>
              <span className="text-[11px] text-[#94A3B8]">
                Cho người thân biết bạn đã về nhà an toàn
              </span>
            </div>
            <Switch
              checked={sharing}
              onCheckedChange={(value) => {
                setSharing(value);
                if (value && !shareUrl) shareMutation.mutate(false);
              }}
              aria-label="Chia sẻ hành trình trực tiếp"
            />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="relative h-40 overflow-hidden rounded-2xl border border-[#1E3A6E] bg-[#071530]">
            <svg viewBox="0 0 320 150" className="size-full" fill="none">
              <path
                d="M28 115 C 65 80, 95 75, 130 98 C 165 120, 200 110, 235 80 C 258 60, 275 65, 290 65"
                stroke="#38BDF8"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx="28" cy="115" r="7" fill="#071124" stroke="#38BDF8" strokeWidth="4" />
            </svg>
            <Badge className="zomate-glass absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold text-[#F8FAFC]">
              🍸 {venueName} &gt;
            </Badge>
            <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#38BDF8] bg-[#0C1A36] p-1.5 text-[#F8FAFC] shadow-[0_0_14px_rgba(56,189,248,0.8)]">
              <Car className="size-4" />
            </div>
            <div className="absolute right-5 top-10 flex size-9 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] text-white shadow-[0_0_18px_rgba(56,189,248,0.85)]">
              <Home className="size-4" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1E3A6E] bg-[#071124]/85 px-3 py-2">
            <code className="truncate text-xs font-semibold text-[#E2E8F0]">
              🔗 {displayShare.replace(/^https?:\/\//, "")}
            </code>
            <Button
              type="button"
              size="sm"
              disabled={!shareUrl}
              onClick={() => {
                if (!shareUrl) return;
                navigator.clipboard?.writeText(shareUrl).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="zomate-cta h-8 rounded-xl px-3 text-xs font-bold text-[#F8FAFC]"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              <span>{copied ? "Đã chép" : "Sao chép"}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <PrimaryGradientButton
        type="button"
        disabled={shareMutation.isPending || !latestMatch}
        onClick={() => shareMutation.mutate(true)}
        className="zomate-cta h-12 w-full rounded-full text-sm font-bold"
      >
        <ShieldCheck className="size-4" />
        <span>
          {checkedIn
            ? "Đã check-in về nhà an toàn ✓"
            : "Đã về nhà an toàn ✓ (+2 Trust)"}
        </span>
      </PrimaryGradientButton>

      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setReportOpen(true);
          toast.message("Mở form báo cáo ở tab Đánh giá");
        }}
        className="h-11 w-full rounded-full border-red-500/60 bg-red-950/25 text-xs font-bold text-red-400 hover:bg-red-950/40"
      >
        <AlertTriangle className="size-4" />
        <span>Gửi tín hiệu SOS / Báo cáo</span>
      </Button>
    </div>
  );

  const reviewPanel = (
    <Card className="zomate-glass rounded-2xl border-0">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-extrabold text-[#F8FAFC]">
          Đánh giá sau kèo
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-[#1E3A6E] bg-[#071530] p-3.5">
          <img
            src={DEMO_MEDIA.venues.biaCraft}
            alt={venueName}
            className="pointer-events-none absolute inset-y-0 right-0 w-32 object-cover opacity-25"
          />
          <Avatar className="relative z-10 size-13 border-2 border-[#38BDF8]">
            <AvatarImage
              src={partner?.avatarUrl || DEMO_MEDIA.avatars.minhAnh}
              alt={partner?.displayName || "Đối tác"}
              className="object-cover"
            />
            <AvatarFallback className="bg-[#13223D] text-xs font-bold">
              {(partner?.displayName || "MA").slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="relative z-10 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[#F8FAFC]">
                {partner?.displayName || "Chưa có match"}
              </span>
              {partner?.isKycVerified ? <KycBadge label="KYC ✓" /> : null}
            </div>
            <span className="text-xs text-[#CBD5E1]">
              🍸 {venueName}
            </span>
          </div>
        </div>

        <div className="relative mt-2 flex flex-col items-center gap-3 rounded-2xl border border-[#2563EB]/50 bg-[#0A1835] p-5 pt-7">
          <div className="absolute -top-5 flex size-10 items-center justify-center rounded-full border border-[#38BDF8] bg-[#0C1A36] shadow-[0_0_18px_rgba(56,189,248,0.65)]">
            <Star className="size-5 fill-[#38BDF8] text-[#38BDF8]" />
          </div>
          <span className="text-sm font-extrabold text-[#F8FAFC]">
            Bạn thấy buổi gặp thế nào?
          </span>
          <div className="flex items-center gap-2.5">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setStars(value)}
                aria-label={`${value} sao`}
              >
                <Star
                  className={
                    value <= stars
                      ? "size-9 fill-[#38BDF8] text-[#38BDF8] drop-shadow-[0_0_12px_rgba(56,189,248,0.75)]"
                      : "size-9 text-[#1E3A6E]"
                  }
                />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-[#F8FAFC]">
            🏷 Vibe của kèo này
          </span>
          <ToggleGroup
            multiple
            value={selectedTags}
            onValueChange={setSelectedTags}
            className="flex flex-wrap justify-start gap-2"
          >
            {REVIEW_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <ToggleGroupItem
                  key={tag}
                  value={tag}
                  className="h-9 rounded-full border border-[#1E3A6E] bg-[#071124]/80 px-3.5 text-xs font-semibold text-[#CBD5E1] data-[state=on]:border-[#38BDF8] data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#2563EB] data-[state=on]:to-[#38BDF8] data-[state=on]:text-[#F8FAFC]"
                >
                  {active && (
                    <span className="mr-1 flex size-4 items-center justify-center rounded-full bg-white text-[#2563EB]">
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  )}
                  <span>{tag}</span>
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

        <div className="relative">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 200))}
            placeholder="✏️ Ghi chú thêm (tùy chọn)..."
            className="border-[#1E3A6E] bg-[#071124] pb-6 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
          />
          <span className="absolute bottom-2 right-3 text-[10px] text-[#64748B]">
            {note.length}/200
          </span>
        </div>

        <div className="flex items-center justify-between rounded-full border border-[#1E3A6E] bg-[#071124]/80 px-3.5 py-2.5 text-xs text-[#E2E8F0]">
          <span className="inline-flex items-center gap-2">
            <Lock className="size-4 text-[#38BDF8]" />
            Đánh giá ẩn danh 2 chiều
          </span>
          <Info className="size-4 text-[#94A3B8]" />
        </div>

        <PrimaryGradientButton
          type="button"
          disabled={reviewMutation.isPending || !latestMatch || reviewSubmitted}
          onClick={() => reviewMutation.mutate()}
          className="zomate-cta h-12 w-full rounded-full text-sm font-bold"
        >
          <Send className="size-4" />
          <span>
            {reviewSubmitted
              ? "Đã gửi đánh giá ✓"
              : reviewMutation.isPending
                ? "Đang gửi..."
                : "Gửi đánh giá"}
          </span>
        </PrimaryGradientButton>

        <button
          type="button"
          onClick={() => setReportOpen((v) => !v)}
          className="text-center text-xs font-semibold text-[#38BDF8] underline hover:text-red-400"
        >
          Báo cáo vi phạm
        </button>

        {reportOpen ? (
          <div className="flex flex-col gap-2 rounded-xl border border-red-500/40 bg-red-950/20 p-3">
            <label className="text-xs font-semibold text-[#F8FAFC]">
              Lý do
            </label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="h-9 rounded-lg border border-[#1E3A6E] bg-[#071124] px-2 text-xs text-[#F8FAFC]"
            >
              <option value="harassment">Quấy rối</option>
              <option value="no_show">Không đến</option>
              <option value="fake_profile">Hồ sơ giả</option>
              <option value="unsafe">Không an toàn</option>
              <option value="spam">Spam</option>
              <option value="underage">Nghi ngờ dưới 18</option>
              <option value="other">Khác</option>
            </select>
            <label className="text-xs font-semibold text-[#F8FAFC]">
              Chi tiết
            </label>
            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              rows={3}
              placeholder="Mô tả ngắn tình huống..."
              className="rounded-lg border border-[#1E3A6E] bg-[#071124] px-2 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
            />
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
              <input
                type="checkbox"
                checked={blockUser}
                onChange={(e) => setBlockUser(e.target.checked)}
                className="size-3.5 accent-[#38BDF8]"
              />
              Chặn người dùng này
            </label>
            <Button
              type="button"
              disabled={reportMutation.isPending || !partner?.id}
              onClick={() => reportMutation.mutate()}
              className="h-9 bg-red-600 text-xs font-bold text-white hover:bg-red-500"
            >
              {reportMutation.isPending
                ? "Đang gửi..."
                : blockUser
                  ? "Gửi báo cáo & chặn"
                  : "Gửi báo cáo"}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 lg:px-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Link
            href="/discover"
            aria-label="Quay lại"
            className="text-[#F8FAFC] lg:hidden"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <ShieldCheck className="size-6 text-[#38BDF8]" />
          <h1 className="text-xl font-extrabold text-[#F8FAFC]">
            An Toàn Về Nhà
          </h1>
        </div>
        <Info className="size-5 text-[#94A3B8]" />
      </div>

      <Tabs defaultValue="safety" className="lg:hidden">
        <TabsList className="mb-3 grid w-full grid-cols-2 border border-[#1E3A6E] bg-[#0C1A36]">
          <TabsTrigger value="safety">An toàn & Share Trip</TabsTrigger>
          <TabsTrigger value="review">Đánh giá sau kèo</TabsTrigger>
        </TabsList>
        <TabsContent value="safety">{safetyPanel}</TabsContent>
        <TabsContent value="review">{reviewPanel}</TabsContent>
      </Tabs>

      <div className="hidden lg:grid lg:grid-cols-2 lg:gap-6">
        {safetyPanel}
        {reviewPanel}
      </div>
    </div>
  );
}
