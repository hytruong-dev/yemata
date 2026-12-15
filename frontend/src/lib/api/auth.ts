import { apiFetch } from "@/lib/api/client";
import { authStorage } from "@/lib/api/auth-storage";
import type {
  AuthTokensResponse,
  DrinkingCapacity,
  FavDrink,
  KycFaceStatusResponse,
  KycHandoffCreateResponse,
  KycHandoffPublicInfo,
  KycHandoffStatusResponse,
  KycLivenessSessionResponse,
  KycLivenessTelemetry,
  KycLivenessVerifyResponse,
  OtpRequestResponse,
  StyleTag,
} from "@/lib/api/types";

export function normalizeVnPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length === 11) return `0${digits.slice(2)}`;
  if (digits.startsWith("0") && digits.length === 10) return digits;
  return digits;
}

export const authApi = {
  requestOtp(phone: string) {
    return apiFetch<OtpRequestResponse>("/auth/otp/request", {
      method: "POST",
      auth: false,
      body: { phone: normalizeVnPhone(phone) },
    });
  },

  async verifyOtp(phone: string, code: string) {
    const result = await apiFetch<AuthTokensResponse>("/auth/otp/verify", {
      method: "POST",
      auth: false,
      body: { phone: normalizeVnPhone(phone), code },
    });
    authStorage.setTokens(result.accessToken, result.refreshToken);
    return result;
  },

  async loginGoogle(input: {
    idToken: string;
    email?: string;
    displayName?: string;
  }) {
    const result = await apiFetch<AuthTokensResponse>("/auth/google", {
      method: "POST",
      auth: false,
      body: input,
    });
    authStorage.setTokens(result.accessToken, result.refreshToken);
    return result;
  },

  getKycChallenge() {
    return apiFetch<{
      gesture: string;
      instruction: string;
      trustBonus: number;
    }>("/auth/kyc-challenge");
  },

  createKycLivenessSession() {
    return apiFetch<KycLivenessSessionResponse>("/auth/kyc-liveness/session", {
      method: "POST",
      body: {},
    });
  },

  async verifyKycLiveness(
    body: KycLivenessTelemetry & {
      sessionId: string;
      selfieUrl: string;
      kycConsent?: boolean;
      gpsConsent?: boolean;
      birthDate?: string;
      displayName?: string;
      gender?: "male" | "female" | "other";
    },
  ) {
    const result = await apiFetch<KycLivenessVerifyResponse>(
      "/auth/kyc-liveness/verify",
      {
        method: "POST",
        body,
      },
    );
    authStorage.setTokens(result.accessToken, result.refreshToken);
    return result;
  },

  getKycFaceStatus() {
    return apiFetch<KycFaceStatusResponse>("/auth/kyc-face/status");
  },

  async verifyAgeKyc(body: {
    birthDate: string;
    displayName?: string;
    gender?: "male" | "female" | "other";
    drinkingCapacity?: DrinkingCapacity;
    favDrinks?: FavDrink[];
    favFoods?: string[];
    styleTags?: StyleTag[];
    gpsConsent?: boolean;
    kycConsent?: boolean;
    kycGesture?: string;
    kycSelfieUrl?: string;
  }) {
    const result = await apiFetch<{
      accessToken: string;
      refreshToken: string;
      user: AuthTokensResponse["user"];
      kycVerified: boolean;
      trustScoreBonusApplied: number;
      requiresAgeVerification?: boolean;
      requiresFaceKyc?: boolean;
      requiresProfileSetup?: boolean;
      isProfileCompleted?: boolean;
      requiresOnboarding?: boolean;
    }>("/auth/verify-age-kyc", {
      method: "POST",
      body,
    });
    authStorage.setTokens(result.accessToken, result.refreshToken);
    return result;
  },

  async logout() {
    const accessToken = authStorage.getAccessToken();
    const refreshToken = authStorage.getRefreshToken();
    try {
      // BE logout requires JWT (not @Public). Skip network if session already gone
      // to avoid AUTH_TOKEN_MISSING → cascading /auth/refresh noise.
      if (accessToken || refreshToken) {
        await apiFetch<{ message: string }>("/auth/logout", {
          method: "POST",
          body: refreshToken ? { refreshToken } : {},
          // Do not attempt refresh on 401 during logout
          skipRefresh: true,
        });
      }
    } catch {
      // Best-effort revoke — local clear always wins
    } finally {
      authStorage.clear();
    }
  },

  createKycHandoff() {
    return apiFetch<KycHandoffCreateResponse>("/auth/kyc-handoff", {
      method: "POST",
      body: {},
    });
  },

  getKycHandoff(token: string) {
    return apiFetch<KycHandoffStatusResponse>(`/auth/kyc-handoff/${token}`);
  },

  /** Public — gesture/instruction for mobile QR cold-start (no PII/JWT). */
  getKycHandoffPublic(token: string) {
    return apiFetch<KycHandoffPublicInfo>(
      `/auth/kyc-handoff/${encodeURIComponent(token)}/public`,
      { auth: false },
    );
  },

  completeKycHandoff(
    token: string,
    body: {
      birthDate?: string;
      displayName?: string;
      gender?: "male" | "female" | "other";
      gpsConsent?: boolean;
      kycConsent?: boolean;
      kycSelfieUrl?: string;
      liveness?: KycLivenessTelemetry;
    },
  ) {
    return apiFetch<KycHandoffStatusResponse>(
      `/auth/kyc-handoff/${encodeURIComponent(token)}/complete`,
      {
        method: "POST",
        auth: false,
        body,
      },
    );
  },
};
