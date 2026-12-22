import type { TimeSlot } from "@/lib/api/types";

export type LenDenIntent = "ban" | "cap";

export type LenDenPrefs = {
  intent: LenDenIntent;
  timeSlot: TimeSlot;
  radiusMeters: number;
  locationConsent: boolean;
};

export const LENDEN_STORAGE = {
  intent: "yemata.lenden.intent",
  timeSlot: "yemata.lenden.timeSlot",
  radius: "yemata.lenden.radius",
  consent: "yemata.lenden.locationConsent",
  expired: "yemata.lenden.expired",
  wasActive: "yemata.lenden.wasActive",
} as const;

export const LENDEN_DEFAULT_PREFS: LenDenPrefs = {
  intent: "ban",
  timeSlot: "tonight",
  radiusMeters: 3000,
  locationConsent: false,
};

export const LENDEN_FREE_RADIUS_STEPS = [3000, 5000, 8000, 10000] as const;
export const LENDEN_PLUS_RADIUS_STEPS = [3000, 5000, 8000, 10000, 15000] as const;

function readStorage(key: string) {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // ignore quota / private mode
  }
}

function removeStorage(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function formatLenDenTimeSlot(slot?: TimeSlot | null) {
  if (slot === "now") return "Bây giờ";
  if (slot === "late_night") return "Đêm muộn";
  return "Tối nay";
}

export function formatLenDenRadiusKm(meters: number) {
  return `${Math.round(meters / 1000)} km`;
}

export function formatLenDenIntent(intent: LenDenIntent) {
  return intent === "cap" ? "Tìm cặp" : "Tìm bàn";
}

export function readLenDenPrefs(): LenDenPrefs {
  const intentRaw = readStorage(LENDEN_STORAGE.intent);
  const timeRaw = readStorage(LENDEN_STORAGE.timeSlot);
  const radiusRaw = Number(readStorage(LENDEN_STORAGE.radius) || 3000);
  const consent = readStorage(LENDEN_STORAGE.consent) === "1";

  const intent: LenDenIntent = intentRaw === "cap" ? "cap" : "ban";
  const timeSlot: TimeSlot =
    timeRaw === "now" || timeRaw === "late_night" || timeRaw === "tonight"
      ? timeRaw
      : "tonight";
  const radiusMeters =
    Number.isFinite(radiusRaw) && radiusRaw >= 1000 ? radiusRaw : 3000;

  return { intent, timeSlot, radiusMeters, locationConsent: consent };
}

export function writeLenDenPrefs(prefs: LenDenPrefs) {
  writeStorage(LENDEN_STORAGE.intent, prefs.intent);
  writeStorage(LENDEN_STORAGE.timeSlot, prefs.timeSlot);
  writeStorage(LENDEN_STORAGE.radius, String(prefs.radiusMeters));
  writeStorage(LENDEN_STORAGE.consent, prefs.locationConsent ? "1" : "0");
}

export function markLenDenActive() {
  writeStorage(LENDEN_STORAGE.wasActive, "1");
  removeStorage(LENDEN_STORAGE.expired);
}

export function markLenDenExpired() {
  writeStorage(LENDEN_STORAGE.expired, "1");
  writeStorage(LENDEN_STORAGE.wasActive, "1");
}

export function clearLenDenExpired() {
  removeStorage(LENDEN_STORAGE.expired);
}

export function markLenDenManualOff() {
  removeStorage(LENDEN_STORAGE.expired);
  removeStorage(LENDEN_STORAGE.wasActive);
}

export function isLenDenExpiredFlag() {
  return readStorage(LENDEN_STORAGE.expired) === "1";
}

export function wasLenDenActive() {
  return readStorage(LENDEN_STORAGE.wasActive) === "1";
}

export function writeDiscoverTab(intent: LenDenIntent) {
  try {
    sessionStorage.setItem("yemata.discover.tab", intent);
  } catch {
    // ignore
  }
}
