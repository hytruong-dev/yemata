import type { AuthUser } from "@/lib/api/types";

type AccessTokenClaims = {
  sub?: string;
  phone?: string | null;
  email?: string | null;
  isAdultVerified?: boolean;
  isKycVerified?: boolean;
  accountStatus?: AuthUser["accountStatus"];
  subscriptionTier?: AuthUser["subscriptionTier"];
  exp?: number;
};

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad =
    padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  return atob(padded + pad);
}

export function readAccessTokenClaims(
  token: string,
): AccessTokenClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2 || !parts[1]) return null;
    return JSON.parse(base64UrlDecode(parts[1])) as AccessTokenClaims;
  } catch {
    return null;
  }
}

/** Hydrate a minimal AuthUser from JWT when /profile/me is blocked by age gate. */
export function authUserFromAccessToken(token: string): AuthUser | null {
  const claims = readAccessTokenClaims(token);
  if (!claims?.sub) return null;

  const fallbackName =
    claims.email?.split("@")[0] ||
    claims.phone ||
    "ZoMate Member";

  return {
    id: claims.sub,
    phone: claims.phone ?? null,
    email: claims.email ?? null,
    displayName: fallbackName,
    isKycVerified: Boolean(claims.isKycVerified),
    trustScore: 0,
    accountStatus: claims.accountStatus ?? "active",
    subscriptionTier: claims.subscriptionTier ?? "free",
    isAdultVerified: Boolean(claims.isAdultVerified),
  };
}
