export function formatMeetupWhen(iso?: string | null) {
  if (!iso) return "19:00 · Hôm nay";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "19:00 · Hôm nay";
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const today = new Date();
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  if (sameDay) return `${time} · Hôm nay`;
  return `${time} · ${date.toLocaleDateString("vi-VN")}`;
}

export function formatVnd(amount: number) {
  return `${Math.max(0, Math.round(amount)).toLocaleString("vi-VN")} đ`;
}

export function parseVndInput(raw: string) {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return 0;
  return Number(digits);
}

export function maskAccountTail(accountNumber: string) {
  const trimmed = accountNumber.trim();
  if (trimmed.length < 2) return "••";
  return `••${trimmed.slice(-2)}`;
}

export function mapsSearchUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
