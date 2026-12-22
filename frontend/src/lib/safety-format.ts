import type { VibeCategory } from "@/lib/api/types";
import { vibeFoodLabel } from "@/lib/discover-format";

export function formatClockHm(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function formatShareWhenDistrict(
  scheduledTime?: string | null,
  district?: string | null,
) {
  const time = formatClockHm(scheduledTime) || "19:00";
  const place = district?.trim();
  return place ? `${time} · ${place}` : time;
}

export function formatLinkExpiry(iso?: string | null) {
  const time = formatClockHm(iso);
  return time ? `Liên kết hết hạn lúc ${time}` : "Liên kết hết hạn sau 12 giờ";
}

export function safetyVibeTitle(vibe?: VibeCategory | string | null) {
  const label = vibeFoodLabel((vibe as VibeCategory) || null);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function relativeMeetupDay(iso?: string | null) {
  if (!iso) return "Hôm nay";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Hôm nay";
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startToday.getTime() - startDate.getTime()) / 86_400_000,
  );
  if (diffDays === 0) return "Hôm nay";
  if (diffDays === 1) return "Hôm qua";
  return date.toLocaleDateString("vi-VN");
}

export function firstNameOf(displayName?: string | null) {
  const trimmed = displayName?.trim();
  if (!trimmed) return "bạn";
  return trimmed.split(/\s+/)[0] || trimmed;
}

function copyWithTextarea(url: string) {
  const field = document.createElement("textarea");
  field.value = url;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.left = "-9999px";
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(field);
  return copied;
}

export async function copyShareUrl(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    try {
      return copyWithTextarea(url);
    } catch {
      return false;
    }
  }
}

export async function shareOrCopyUrl(url: string) {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "YÊMATA", url });
      return "shared" as const;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled" as const;
      }
    }
  }
  return (await copyShareUrl(url)) ? ("copied" as const) : ("failed" as const);
}
