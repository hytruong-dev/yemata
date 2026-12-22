/** OTP signup placeholder — must not count as a real display name. */
export const OTP_PLACEHOLDER_NAME_RE = /^Yemata_\d{4}$/i;

/** BE temporary birth date before Age Gate. */
export const PLACEHOLDER_BIRTH_DATE = "2099-01-01";

/**
 * Hard routing gate: age + Thần Cồn profile only.
 * Face KYC is a soft feature gate (Để sau được) — BE `requiresOnboarding`
 * currently ORs Face KYC, so FE ignores that composite flag.
 */
export function needsOnboarding(flags: {
  requiresOnboarding?: boolean;
  requiresAgeVerification?: boolean;
  requiresFaceKyc?: boolean;
  requiresProfileSetup?: boolean;
}) {
  return Boolean(
    flags.requiresAgeVerification || flags.requiresProfileSetup,
  );
}

export function displayNameForForm(name?: string | null): string {
  const trimmed = name?.trim() ?? "";
  if (!trimmed) return "";
  if (OTP_PLACEHOLDER_NAME_RE.test(trimmed)) return "";
  return trimmed;
}

export function birthDateForForm(date?: string | null): string {
  if (!date || date === PLACEHOLDER_BIRTH_DATE) return "";
  return date;
}

export function deriveRequiresProfileSetup(
  source: {
    requiresProfileSetup?: boolean | null;
    isProfileCompleted?: boolean | null;
  },
  flag?: boolean,
): boolean {
  if (typeof flag === "boolean") return flag;
  if (typeof source.requiresProfileSetup === "boolean") {
    return source.requiresProfileSetup;
  }
  if (typeof source.isProfileCompleted === "boolean") {
    return !source.isProfileCompleted;
  }
  return false;
}
