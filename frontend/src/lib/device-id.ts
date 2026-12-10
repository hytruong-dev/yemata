const STORAGE_KEY = "yemata_device_id";

function createUuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ym-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Stable device UUID for `X-Device-Id` (new-device re-verify). */
export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY)?.trim();
    if (existing) return existing;
    const next = createUuid();
    window.localStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    return createUuid();
  }
}
