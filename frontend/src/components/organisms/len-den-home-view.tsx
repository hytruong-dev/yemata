"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  LenDenCountdownRing,
  LenDenCrescentMoon,
  LenDenLantern,
  LenDenPinOff,
  LenDenRadiusSheet,
  LenDenTimeSheet,
} from "@/components/molecules";
import { useLiveSession } from "@/hooks/use-live-session";
import type { TimeSlot } from "@/lib/api/types";
import { getCurrentPositionStrict, isGeoAccessError } from "@/lib/geo";
import {
  clearLenDenExpired,
  formatLenDenIntent,
  formatLenDenRadiusKm,
  formatLenDenTimeSlot,
  isLenDenExpiredFlag,
  LENDEN_DEFAULT_PREFS,
  markLenDenActive,
  markLenDenExpired,
  markLenDenManualOff,
  readLenDenPrefs,
  wasLenDenActive,
  writeDiscoverTab,
  writeLenDenPrefs,
  type LenDenIntent,
  type LenDenPrefs,
} from "@/lib/len-den-prefs";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { useFaceKycGate } from "@/providers/face-kyc-gate-provider";

const CTA_CLASS =
  "h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#38DDF3] disabled:opacity-50";

function sessionDurationSeconds(createdAt?: string | null, expiresAt?: string | null) {
  if (createdAt && expiresAt) {
    const start = new Date(createdAt).getTime();
    const end = new Date(expiresAt).getTime();
    const seconds = Math.floor((end - start) / 1000);
    if (Number.isFinite(seconds) && seconds > 0) return seconds;
  }
  return 6 * 3600;
}

export function LenDenHomeView() {
  const router = useRouter();
  const live = useLiveSession();
  const { user, profile, requiresFaceKyc } = useAuth();
  const { ensureFaceKyc } = useFaceKycGate();

  const [prefs, setPrefs] = React.useState<LenDenPrefs>(LENDEN_DEFAULT_PREFS);
  const [hydrated, setHydrated] = React.useState(false);
  const [timeOpen, setTimeOpen] = React.useState(false);
  const [radiusOpen, setRadiusOpen] = React.useState(false);
  const [gpsError, setGpsError] = React.useState(false);
  const [justExtended, setJustExtended] = React.useState(false);
  const [expired, setExpired] = React.useState(false);
  const [editingExpired, setEditingExpired] = React.useState(false);

  const isPlus =
    user?.subscriptionTier === "plus" || profile?.subscriptionTier === "plus";
  const remainingSeconds = live.session?.remainingSeconds;
  const remaining = remainingSeconds ?? 0;
  const liveReady = !live.query.isLoading;
  const sessionLive = Boolean(
    live.isActive && (remainingSeconds == null || remainingSeconds > 0),
  );

  React.useEffect(() => {
    const stored = readLenDenPrefs();
    setPrefs(stored);
    setExpired(isLenDenExpiredFlag());
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated || !liveReady) return;

    if (live.isActive && remaining > 0) {
      markLenDenActive();
      setExpired(false);
      setEditingExpired(false);
      return;
    }

    if (
      live.query.isFetched &&
      remaining <= 0 &&
      (live.isActive || wasLenDenActive())
    ) {
      markLenDenExpired();
      setExpired(true);
    }
  }, [
    hydrated,
    live.isActive,
    live.query.isFetched,
    liveReady,
    remaining,
  ]);

  React.useEffect(() => {
    if (!live.isActive) return;
    if (remainingSeconds == null || remainingSeconds > 0) return;
    markLenDenExpired();
    setExpired(true);
    setJustExtended(false);
  }, [live.isActive, remainingSeconds]);

  function updatePrefs(next: LenDenPrefs) {
    setPrefs(next);
    writeLenDenPrefs(next);
  }

  async function enableSession() {
    if (requiresFaceKyc) {
      const ok = await ensureFaceKyc();
      if (!ok) return;
    }

    try {
      const geo = await getCurrentPositionStrict();
      writeLenDenPrefs(prefs);
      await live.upsert.mutateAsync({
        lat: geo.lat,
        lng: geo.lng,
        timeSlot: prefs.timeSlot,
        searchRadiusMeters: prefs.radiusMeters,
        vibeCategory: "craft_beer",
        billPolicy: "campuchia",
      });
      markLenDenActive();
      setGpsError(false);
      setExpired(false);
      setEditingExpired(false);
      setJustExtended(false);
    } catch (error) {
      if (isGeoAccessError(error)) {
        setGpsError(true);
      }
    }
  }

  async function turnOffSession() {
    await live.end.mutateAsync();
    markLenDenManualOff();
    setExpired(false);
    setJustExtended(false);
    setGpsError(false);
    setEditingExpired(false);
  }

  async function extendSession() {
    await live.extend.mutateAsync();
    setJustExtended(true);
  }

  function goDiscover() {
    writeDiscoverTab(prefs.intent);
    router.push("/discover");
  }

  const intentLabel = formatLenDenIntent(prefs.intent);
  const radiusLabel = formatLenDenRadiusKm(
    live.session?.searchRadiusMeters ?? prefs.radiusMeters,
  );
  const timeLabel = formatLenDenTimeSlot(
    (live.session?.timeSlot as TimeSlot | undefined) ?? prefs.timeSlot,
  );

  const showGps = gpsError;
  const showLive = !showGps && sessionLive && !justExtended;
  const showExtended = !showGps && sessionLive && justExtended;
  const showExpired =
    !showGps && !sessionLive && expired && !editingExpired && liveReady;
  const showSetup =
    hydrated && liveReady && !showGps && !showLive && !showExtended && !showExpired;

  const duration = sessionDurationSeconds(
    live.session?.createdAt,
    live.session?.expiresAt,
  );
  const progress = duration > 0 ? remaining / duration : 0;
  const busy =
    live.upsert.isPending || live.end.isPending || live.extend.isPending;

  if (!hydrated || !liveReady) {
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col px-5 pt-8">
        <p className="text-[15px] font-medium text-white">YÊMATA</p>
        <h1 className="mt-3 text-[34px] leading-none font-black tracking-tight text-white">
          Lên Đèn
        </h1>
        <p className="mt-8 text-sm text-[#94A3B8]">Đang tải phiên...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5.5rem)] w-full max-w-md flex-col px-5 pt-7 pb-6">
      <p className="text-[15px] font-medium tracking-wide text-white">YÊMATA</p>

      {showSetup ? (
        <SetupScreen
          prefs={prefs}
          timeOpen={timeOpen}
          radiusOpen={radiusOpen}
          isPlus={isPlus}
          busy={busy}
          onIntent={(intent) => updatePrefs({ ...prefs, intent })}
          onTimeOpen={setTimeOpen}
          onRadiusOpen={setRadiusOpen}
          onTimeSlot={(timeSlot) => updatePrefs({ ...prefs, timeSlot })}
          onRadius={(radiusMeters) => updatePrefs({ ...prefs, radiusMeters })}
          onConsent={(locationConsent) =>
            updatePrefs({ ...prefs, locationConsent })
          }
          onEnable={() => void enableSession()}
        />
      ) : null}

      {showLive ? (
        <LiveScreen
          timeLeft={live.timeLeft}
          progress={progress}
          subtitle={`${intentLabel} · ${radiusLabel}`}
          cta={intentLabel}
          busy={busy}
          onExtend={() => void extendSession()}
          onEnd={() => void turnOffSession()}
          onDiscover={goDiscover}
        />
      ) : null}

      {showExtended ? (
        <ExtendedScreen
          timeLeft={live.timeLeft}
          progress={progress}
          subtitle={`${intentLabel} · ${radiusLabel}`}
          cta={intentLabel}
          onDiscover={goDiscover}
        />
      ) : null}

      {showExpired ? (
        <ExpiredScreen
          summary={`${intentLabel} · ${timeLabel} · ${radiusLabel}`}
          busy={busy}
          onEdit={() => {
            clearLenDenExpired();
            setExpired(false);
            setEditingExpired(true);
          }}
          onRestart={() => void enableSession()}
        />
      ) : null}

      {showGps ? (
        <GpsErrorScreen busy={busy} onRetry={() => void enableSession()} />
      ) : null}
    </div>
  );
}

function SetupScreen({
  prefs,
  timeOpen,
  radiusOpen,
  isPlus,
  busy,
  onIntent,
  onTimeOpen,
  onRadiusOpen,
  onTimeSlot,
  onRadius,
  onConsent,
  onEnable,
}: {
  prefs: LenDenPrefs;
  timeOpen: boolean;
  radiusOpen: boolean;
  isPlus: boolean;
  busy: boolean;
  onIntent: (intent: LenDenIntent) => void;
  onTimeOpen: (open: boolean) => void;
  onRadiusOpen: (open: boolean) => void;
  onTimeSlot: (slot: TimeSlot) => void;
  onRadius: (meters: number) => void;
  onConsent: (checked: boolean) => void;
  onEnable: () => void;
}) {
  return (
    <>
      <div className="mt-3 flex items-start justify-between gap-3">
        <h1 className="text-[40px] leading-none font-black tracking-tight text-white">
          Lên Đèn
        </h1>
        <LenDenLantern className="mt-[-6px] h-[92px] w-[68px] shrink-0" />
      </div>

      <p className="mt-8 text-[18px] font-medium text-white">Bạn muốn tìm gì?</p>

      <ToggleGroup
        value={[prefs.intent]}
        onValueChange={(next) => {
          const selected = Array.isArray(next) ? next[0] : next;
          if (selected === "ban" || selected === "cap") onIntent(selected);
        }}
        className="mt-4 grid w-full grid-cols-2 gap-3"
      >
        <ToggleGroupItem
          value="ban"
          className={cn(
            "h-12 rounded-2xl border-0 bg-[#122033] text-[16px] font-bold text-white hover:bg-[#173049] hover:text-white",
            "data-[pressed]:bg-[#2DD4EE] data-[pressed]:text-black",
            "aria-pressed:bg-[#2DD4EE] aria-pressed:text-black",
          )}
        >
          Bàn
        </ToggleGroupItem>
        <ToggleGroupItem
          value="cap"
          className={cn(
            "h-12 rounded-2xl border-0 bg-[#122033] text-[16px] font-bold text-white hover:bg-[#173049] hover:text-white",
            "data-[pressed]:bg-[#2DD4EE] data-[pressed]:text-black",
            "aria-pressed:bg-[#2DD4EE] aria-pressed:text-black",
          )}
        >
          Cặp
        </ToggleGroupItem>
      </ToggleGroup>

      <div className="mt-8">
        <PrefRow
          label="Thời gian"
          value={formatLenDenTimeSlot(prefs.timeSlot)}
          onClick={() => onTimeOpen(true)}
        />
        <PrefRow
          label="Bán kính"
          value={formatLenDenRadiusKm(prefs.radiusMeters)}
          onClick={() => onRadiusOpen(true)}
        />
      </div>

      <label className="mt-6 flex cursor-pointer items-start gap-3">
        <Checkbox
          checked={prefs.locationConsent}
          onCheckedChange={(checked) => onConsent(checked === true)}
          className="mt-0.5 size-[18px] rounded-[4px] border-white/70 data-checked:border-[#2DD4EE] data-checked:bg-[#2DD4EE] data-checked:text-black"
          aria-label="Cho phép dùng vị trí để tìm bạn gần đây"
        />
        <span className="text-[15px] leading-5 text-white">
          Cho phép dùng vị trí để tìm bạn gần đây
        </span>
      </label>
      <p className="mt-2 pl-[30px] text-[13px] text-[#94A3B8]">
        Vị trí hiển thị lệch 200–400 m
      </p>

      <div className="mt-auto pt-10">
        <Button
          type="button"
          disabled={!prefs.locationConsent || busy}
          onClick={onEnable}
          className={CTA_CLASS}
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : null}
          Bật Lên Đèn
        </Button>
      </div>

      <LenDenTimeSheet
        open={timeOpen}
        onOpenChange={onTimeOpen}
        value={prefs.timeSlot}
        onChange={onTimeSlot}
      />
      <LenDenRadiusSheet
        open={radiusOpen}
        onOpenChange={onRadiusOpen}
        value={prefs.radiusMeters}
        isPlus={isPlus}
        onChange={onRadius}
      />
    </>
  );
}

function PrefRow({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-14 w-full items-center justify-between border-b border-white/10 text-left"
    >
      <span className="text-[16px] text-white">{label}</span>
      <span className="inline-flex items-center gap-1 text-[16px] text-white">
        {value}
        <ChevronRight className="size-4 text-[#94A3B8]" />
      </span>
    </button>
  );
}

function LiveScreen({
  timeLeft,
  progress,
  subtitle,
  cta,
  busy,
  onExtend,
  onEnd,
  onDiscover,
}: {
  timeLeft: string;
  progress: number;
  subtitle: string;
  cta: string;
  busy: boolean;
  onExtend: () => void;
  onEnd: () => void;
  onDiscover: () => void;
}) {
  return (
    <>
      <h1 className="mt-3 text-[40px] leading-none font-black tracking-tight text-white">
        Lên Đèn
      </h1>
      <LenDenCountdownRing
        className="mt-10"
        progress={progress}
        timeLabel={timeLeft}
      />
      <p className="mt-8 text-center text-[18px] font-semibold text-white">
        {subtitle}
      </p>
      <div className="mt-6 flex items-center justify-center gap-10">
        <button
          type="button"
          disabled={busy}
          onClick={onExtend}
          className="min-h-11 text-[16px] font-medium text-[#94A3B8] disabled:opacity-50"
        >
          Gia hạn 2 giờ
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onEnd}
          className="min-h-11 text-[16px] font-medium text-[#94A3B8] disabled:opacity-50"
        >
          Tắt phiên
        </button>
      </div>
      <div className="mt-auto pt-10">
        <Button type="button" onClick={onDiscover} className={CTA_CLASS}>
          {cta}
        </Button>
      </div>
    </>
  );
}

function ExtendedScreen({
  timeLeft,
  progress,
  subtitle,
  cta,
  onDiscover,
}: {
  timeLeft: string;
  progress: number;
  subtitle: string;
  cta: string;
  onDiscover: () => void;
}) {
  return (
    <>
      <h1 className="mt-3 text-[40px] leading-none font-black tracking-tight text-white">
        Lên Đèn
      </h1>
      <LenDenCountdownRing
        className="mt-10"
        progress={progress}
        timeLabel={timeLeft}
      />
      <p className="mt-8 flex items-center justify-center gap-2 text-[18px] font-semibold text-white">
        <MapPin className="size-5 text-white" />
        {subtitle}
      </p>
      <div className="mt-5 flex justify-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#122033] px-4 py-2 text-[14px] font-semibold text-white">
          <Check className="size-4 text-[#2DD4EE]" />
          Đã gia hạn 2 giờ
        </span>
      </div>
      <div className="mt-auto pt-10">
        <Button type="button" onClick={onDiscover} className={CTA_CLASS}>
          {cta}
        </Button>
      </div>
    </>
  );
}

function ExpiredScreen({
  summary,
  busy,
  onEdit,
  onRestart,
}: {
  summary: string;
  busy: boolean;
  onEdit: () => void;
  onRestart: () => void;
}) {
  return (
    <>
      <h1 className="mt-3 text-[40px] leading-none font-black tracking-tight text-white">
        Lên Đèn
      </h1>
      <div className="mt-24">
        <LenDenCrescentMoon className="size-10" />
        <h2 className="mt-6 text-[28px] font-extrabold text-white">
          Phiên đã kết thúc
        </h2>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[15px] text-[#94A3B8]">{summary}</p>
          <button
            type="button"
            onClick={onEdit}
            className="min-h-11 shrink-0 text-[15px] font-medium text-[#94A3B8]"
          >
            Chỉnh sửa
          </button>
        </div>
      </div>
      <div className="mt-auto pt-10">
        <Button
          type="button"
          disabled={busy}
          onClick={onRestart}
          className={CTA_CLASS}
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : null}
          Bật lại
        </Button>
      </div>
    </>
  );
}

function GpsErrorScreen({
  busy,
  onRetry,
}: {
  busy: boolean;
  onRetry: () => void;
}) {
  return (
    <>
      <h1 className="mt-3 text-[40px] leading-none font-black tracking-tight text-white">
        Lên Đèn
      </h1>
      <div className="mt-28 flex flex-col items-start">
        <LenDenPinOff className="size-[72px]" />
        <h2 className="mt-8 text-[28px] font-extrabold text-white">
          Chưa có quyền vị trí
        </h2>
        <p className="mt-3 max-w-[280px] text-[16px] leading-6 text-[#94A3B8]">
          Cho phép truy cập vị trí trong cài đặt trình duyệt.
        </p>
      </div>
      <div className="mt-auto pt-10">
        <Button
          type="button"
          disabled={busy}
          onClick={onRetry}
          className={CTA_CLASS}
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : null}
          Thử lại
        </Button>
      </div>
    </>
  );
}
