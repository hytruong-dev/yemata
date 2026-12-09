/** Matches backend `@yemata/shared` age gate (Law 44/2019/QH14). */
export const MIN_ADULT_AGE = 18;

export const UNDER_18_WARNING =
  "Người dưới 18 tuổi không được uống rượu, bia.";

export function calculateAge(
  birthDate: Date | string,
  now: Date = new Date(),
): number {
  const dob =
    typeof birthDate === "string"
      ? new Date(`${birthDate}T00:00:00Z`)
      : birthDate;
  if (Number.isNaN(dob.getTime())) return -1;

  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())
  ) {
    age -= 1;
  }
  return age;
}

export function isAdult(
  birthDate: Date | string,
  now: Date = new Date(),
): boolean {
  return calculateAge(birthDate, now) >= MIN_ADULT_AGE;
}

/** Latest YYYY-MM-DD that still satisfies MIN_ADULT_AGE today. */
export function maxBirthDateForAdult(now: Date = new Date()): string {
  const cutoff = new Date(
    Date.UTC(
      now.getUTCFullYear() - MIN_ADULT_AGE,
      now.getUTCMonth(),
      now.getUTCDate(),
    ),
  );
  return cutoff.toISOString().slice(0, 10);
}

/** Local calendar date as YYYY-MM-DD — use as `max` so DOB cannot be in the future. */
export function todayLocalDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isFutureBirthDate(
  birthDate: string,
  now: Date = new Date(),
): boolean {
  if (!birthDate) return false;
  return birthDate > todayLocalDate(now);
}
