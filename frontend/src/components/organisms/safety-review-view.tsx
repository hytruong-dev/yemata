"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Info,
  Lock,
  MapPin,
  Send,
  ShieldCheck,
  Star,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  KycBadge,
  LegalComplianceBanner,
  PrimaryGradientButton,
} from "@/components/atoms";
import { RideHomeCard } from "@/components/molecules";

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

  const safetyPanel = (
    <div className="flex flex-col gap-4">
      <RideHomeCard />

      <Card className="border-[#1E3A5F] bg-[#0F1D36]">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <CardTitle className="text-sm font-bold text-[#F8FAFC]">
                Chia sẻ hành trình 12h
              </CardTitle>
              <span className="text-[11px] text-[#94A3B8]">
                Cho người thân biết bạn đã về nhà an toàn
              </span>
            </div>
            <Switch
              checked={sharing}
              onCheckedChange={setSharing}
              aria-label="Chia sẻ hành trình trực tiếp"
            />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl border border-[#1E3A5F] bg-[#071124]">
            <div className="absolute inset-x-8 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-[#38BDF8] via-[#2563EB] to-[#38BDF8]" />
            <Badge className="relative z-10 border border-[#38BDF8]/50 bg-[#0F1D36] text-xs text-[#F8FAFC]">
              <MapPin className="size-3.5 text-[#38BDF8]" />
              <span>BiaCraft Q1 &gt; Nhà</span>
            </Badge>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1E3A5F] bg-[#071124]/80 px-3 py-2">
            <code className="text-xs text-[#CBD5E1]">zomate.vn/trip/9a8b</code>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                navigator.clipboard
                  ?.writeText("https://zomate.vn/trip/9a8b")
                  .catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="h-8 rounded-xl bg-[#2563EB] px-3 text-xs text-[#F8FAFC]"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              <span>{copied ? "Đã chép" : "Sao chép"}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <PrimaryGradientButton
        type="button"
        onClick={() => setCheckedIn(true)}
        className="h-12 w-full rounded-full text-sm"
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
        className="h-11 w-full rounded-full border-red-500/50 bg-red-950/20 text-xs font-semibold text-red-400 hover:bg-red-950/40"
      >
        <AlertTriangle className="size-4" />
        <span>Gửi tín hiệu SOS</span>
      </Button>
    </div>
  );

  const reviewPanel = (
    <Card className="border-[#1E3A5F] bg-[#0F1D36]">
      <CardHeader>
        <CardTitle className="text-base font-bold text-[#F8FAFC]">
          Đánh giá sau kèo
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-[#1E3A5F] bg-[#071124]/70 p-3">
          <Avatar className="size-11 border border-[#38BDF8]/50">
            <AvatarFallback className="bg-[#13223D] text-xs font-bold text-[#F8FAFC]">
              MA
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#F8FAFC]">Minh Anh</span>
              <KycBadge label="KYC ✓" />
            </div>
            <span className="text-xs text-[#94A3B8]">
              🍸 BiaCraft Thảo Điền • Tối qua
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#1E3A5F] bg-[#071124]/60 p-4">
          <span className="text-sm font-bold text-[#F8FAFC]">
            Bạn thấy buổi gặp thế nào?
          </span>
          <div className="flex items-center gap-2">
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
                      ? "size-8 fill-[#38BDF8] text-[#38BDF8] drop-shadow-[0_0_8px_rgba(56,189,248,0.6)]"
                      : "size-8 text-[#1E3A5F]"
                  }
                />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-[#CBD5E1]">
            Vibe của kèo này
          </span>
          <ToggleGroup
            multiple
            value={selectedTags}
            onValueChange={setSelectedTags}
            className="flex flex-wrap justify-start gap-2"
          >
            {REVIEW_TAGS.map((tag) => (
              <ToggleGroupItem
                key={tag}
                value={tag}
                className="rounded-full border border-[#1E3A5F] bg-[#071124]/80 px-3 py-1.5 text-xs text-[#CBD5E1] data-[state=on]:bg-[#2563EB] data-[state=on]:text-[#F8FAFC]"
              >
                {tag}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="relative">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 200))}
            placeholder="Ghi chú thêm (tùy chọn)..."
            className="border-[#1E3A5F] bg-[#071124] pb-6 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
          />
          <span className="absolute bottom-2 right-3 text-[10px] text-[#64748B]">
            {note.length}/200
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[#1E3A5F] bg-[#071124]/70 px-3 py-2 text-xs text-[#CBD5E1]">
          <span className="inline-flex items-center gap-2">
            <Lock className="size-3.5 text-[#38BDF8]" />
            Đánh giá ẩn danh 2 chiều
          </span>
          <Info className="size-3.5 text-[#94A3B8]" />
        </div>

        <PrimaryGradientButton
          type="button"
          onClick={() => setReviewSubmitted(true)}
          className="h-12 w-full rounded-full text-sm"
        >
          <Send className="size-4" />
          <span>{reviewSubmitted ? "Đã gửi đánh giá ✓" : "Gửi đánh giá"}</span>
        </PrimaryGradientButton>

        <button
          type="button"
          className="text-center text-xs text-[#38BDF8] underline hover:text-red-400"
        >
          Báo cáo vi phạm
        </button>
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 lg:px-8">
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

      <LegalComplianceBanner />

      <Tabs defaultValue="safety" className="lg:hidden">
        <TabsList className="mb-3 grid w-full grid-cols-2 border border-[#1E3A5F] bg-[#0F1D36]">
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
