"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  API_ERROR_CODES,
  authApi,
  authStorage,
  authUserFromAccessToken,
  profileApi,
} from "@/lib/api";
import type {
  AuthUser,
  KycReverifyReason,
  UserProfile,
} from "@/lib/api/types";
import { ApiError } from "@/lib/api/types";
import {
  deriveRequiresProfileSetup,
  needsOnboarding,
} from "@/lib/auth/needs-onboarding";
import { faceKycMessage } from "@/lib/kyc-messages";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { toast } from "sonner";

type AuthStatus = "loading" | "anonymous" | "authenticated";

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  profile: UserProfile | null;
  /** Hard redirect to /kyc — birth date 18+ only (Hybrid Layer 1). */
  requiresAgeVerification: boolean;
  /**
   * Soft Face KYC flag: !isKycVerified || kycReverifyRequired.
   * Interactive actions also open FaceKyc modal; routing may send to /kyc.
   */
  requiresFaceKyc: boolean;
  /** Incomplete Hồ sơ Thần Cồn — hard redirect to /kyc. */
  requiresProfileSetup: boolean;
  kycReverifyRequired: boolean;
  kycReverifyReason: KycReverifyReason | null;
  refreshProfile: () => Promise<void>;
  setSessionFromAuth: (input: {
    user: AuthUser;
    requiresAgeVerification?: boolean;
    requiresFaceKyc?: boolean;
    requiresProfileSetup?: boolean;
    kycReverifyRequired?: boolean;
    kycReverifyReason?: KycReverifyReason | null;
    /** Skip immediate /profile/me refresh (caller will update/refresh). */
    skipProfileRefresh?: boolean;
  }) => void;
  logout: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

const PUBLIC_PATHS = new Set(["/login"]);

function needsAgeVerification(user: AuthUser, flag?: boolean) {
  return flag ?? !user.isAdultVerified;
}

function deriveRequiresFaceKyc(
  user: Pick<
    AuthUser,
    "isKycVerified" | "kycReverifyRequired" | "requiresFaceKyc"
  >,
  flag?: boolean,
) {
  if (typeof flag === "boolean") return flag;
  if (typeof user.requiresFaceKyc === "boolean") return user.requiresFaceKyc;
  return !user.isKycVerified || Boolean(user.kycReverifyRequired);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [status, setStatus] = React.useState<AuthStatus>("loading");
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [requiresAgeVerification, setRequiresAgeVerification] =
    React.useState(false);
  const [requiresFaceKyc, setRequiresFaceKyc] = React.useState(false);
  const [requiresProfileSetup, setRequiresProfileSetup] = React.useState(false);
  const [kycReverifyRequired, setKycReverifyRequired] = React.useState(false);
  const [kycReverifyReason, setKycReverifyReason] =
    React.useState<KycReverifyReason | null>(null);
  const lastReverifyToastKeyRef = React.useRef<string | null>(null);

  const refreshProfile = React.useCallback(async () => {
    const me = await profileApi.me();
    const isAdultVerified =
      typeof me.isAdultVerified === "boolean" ? me.isAdultVerified : true;
    const isKycVerified = Boolean(me.isKycVerified);
    const reverify = Boolean(me.kycReverifyRequired);
    const reason = me.kycReverifyReason ?? null;
    const faceGate =
      typeof me.requiresFaceKyc === "boolean"
        ? me.requiresFaceKyc
        : !isKycVerified || reverify;
    const profileSetup = deriveRequiresProfileSetup(me);
    const isProfileCompleted =
      typeof me.isProfileCompleted === "boolean"
        ? me.isProfileCompleted
        : !profileSetup;

    setProfile({
      ...me,
      isAdultVerified,
      isProfileCompleted,
      requiresProfileSetup: profileSetup,
    });
    setUser({
      id: me.id,
      phone: me.phone,
      email: me.email,
      displayName: me.displayName,
      isKycVerified,
      trustScore: me.trustScore,
      accountStatus: me.accountStatus as AuthUser["accountStatus"],
      subscriptionTier: me.subscriptionTier as AuthUser["subscriptionTier"],
      isAdultVerified,
      kycVerifiedAt: me.kycVerifiedAt ?? null,
      kycFaceEnrolled: me.kycFaceEnrolled,
      kycFaceEnrolledAt: me.kycFaceEnrolledAt ?? null,
      kycReverifyRequired: reverify,
      kycReverifyReason: reason,
      requiresFaceKyc: faceGate,
      isProfileCompleted,
      requiresProfileSetup: profileSetup,
    });
    setRequiresAgeVerification(!isAdultVerified);
    setRequiresFaceKyc(faceGate);
    setRequiresProfileSetup(profileSetup);
    setKycReverifyRequired(reverify);
    setKycReverifyReason(reason);
    setStatus("authenticated");

    // Hybrid: browse + socket after 18+ even if Face KYC pending
    if (isAdultVerified) {
      try {
        connectSocket();
      } catch {
        // socket optional until token ready
      }
    } else {
      disconnectSocket();
    }
  }, []);

  const setSessionFromAuth = React.useCallback(
    (input: {
      user: AuthUser;
      requiresAgeVerification?: boolean;
      requiresFaceKyc?: boolean;
      requiresProfileSetup?: boolean;
      kycReverifyRequired?: boolean;
      kycReverifyReason?: KycReverifyReason | null;
      skipProfileRefresh?: boolean;
    }) => {
      const ageGate = needsAgeVerification(
        input.user,
        input.requiresAgeVerification,
      );
      const reverify =
        input.kycReverifyRequired ??
        Boolean(input.user.kycReverifyRequired);
      const reason =
        input.kycReverifyReason !== undefined
          ? input.kycReverifyReason
          : (input.user.kycReverifyReason ?? null);
      const faceGate = deriveRequiresFaceKyc(input.user, input.requiresFaceKyc);
      const profileSetup = deriveRequiresProfileSetup(
        input.user,
        input.requiresProfileSetup,
      );
      const isProfileCompleted =
        typeof input.user.isProfileCompleted === "boolean"
          ? input.user.isProfileCompleted
          : !profileSetup;

      setUser({
        ...input.user,
        kycReverifyRequired: reverify,
        kycReverifyReason: reason,
        requiresFaceKyc: faceGate,
        isProfileCompleted,
        requiresProfileSetup: profileSetup,
      });
      setRequiresAgeVerification(ageGate);
      setRequiresFaceKyc(faceGate);
      setRequiresProfileSetup(profileSetup);
      setKycReverifyRequired(reverify);
      setKycReverifyReason(reason);
      setStatus("authenticated");

      // Only age gate blocks /profile/me (Hard Gate 18+)
      if (ageGate) {
        setProfile(null);
        disconnectSocket();
        return;
      }

      try {
        connectSocket();
      } catch {
        // ignore
      }
      if (!input.skipProfileRefresh) {
        void refreshProfile().catch(() => {
          // profile may fail transiently; session still valid
        });
      }
    },
    [refreshProfile],
  );

  const logout = React.useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      authStorage.clear();
    }
    disconnectSocket();
    setUser(null);
    setProfile(null);
    setRequiresAgeVerification(false);
    setRequiresFaceKyc(false);
    setRequiresProfileSetup(false);
    setKycReverifyRequired(false);
    setKycReverifyReason(null);
    setStatus("anonymous");
    router.replace("/login");
  }, [router]);

  React.useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const token = authStorage.getAccessToken();
      if (!token) {
        if (!cancelled) setStatus("anonymous");
        return;
      }

      try {
        await refreshProfile();
      } catch (error) {
        if (!(error instanceof ApiError)) {
          if (!cancelled) setStatus("anonymous");
          return;
        }

        if (error.status === 401) {
          authStorage.clear();
          if (!cancelled) setStatus("anonymous");
          return;
        }

        if (error.code === API_ERROR_CODES.AUTH_ACCOUNT_BANNED) {
          authStorage.clear();
          if (!cancelled) {
            setUser(null);
            setProfile(null);
            setRequiresAgeVerification(false);
            setRequiresFaceKyc(false);
            setRequiresProfileSetup(false);
            setKycReverifyRequired(false);
            setKycReverifyReason(null);
            setStatus("anonymous");
          }
          return;
        }

        // Only age gate blocks GET /profile/me now (Hybrid Face KYC)
        if (error.code === API_ERROR_CODES.AGE_VERIFICATION_REQUIRED) {
          const fallbackUser = authUserFromAccessToken(token);
          if (!cancelled) {
            setUser(fallbackUser);
            setProfile(null);
            setRequiresAgeVerification(true);
            setRequiresFaceKyc(
              !fallbackUser?.isKycVerified ||
                Boolean(fallbackUser?.kycReverifyRequired),
            );
            setRequiresProfileSetup(
              deriveRequiresProfileSetup(fallbackUser ?? {}),
            );
            setKycReverifyRequired(
              Boolean(fallbackUser?.kycReverifyRequired),
            );
            setKycReverifyReason(fallbackUser?.kycReverifyReason ?? null);
            setStatus("authenticated");
            disconnectSocket();
          }
          return;
        }

        if (!cancelled) setStatus("anonymous");
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [refreshProfile]);

  React.useEffect(() => {
    if (status === "loading") return;

    const isPublic =
      PUBLIC_PATHS.has(pathname) ||
      pathname.startsWith("/safety/share") ||
      pathname.startsWith("/s/");

    const isKycHandoff = pathname.startsWith("/kyc/handoff");

    if (status === "anonymous" && !isPublic && !isKycHandoff) {
      router.replace("/login");
      return;
    }

    const onboardingNeeded = needsOnboarding({
      requiresAgeVerification,
      requiresFaceKyc,
      requiresProfileSetup,
    });

    if (
      status === "authenticated" &&
      onboardingNeeded &&
      pathname !== "/kyc" &&
      !isKycHandoff
    ) {
      if (requiresFaceKyc || kycReverifyRequired) {
        const toastKey = `${user?.id ?? "anon"}:${kycReverifyReason ?? "face"}`;
        if (lastReverifyToastKeyRef.current !== toastKey) {
          lastReverifyToastKeyRef.current = toastKey;
          toast.info(
            faceKycMessage({
              reverify: kycReverifyRequired || Boolean(kycReverifyReason),
              reason: kycReverifyReason,
            }),
          );
        }
      }
      router.replace("/kyc");
      return;
    }

    if (
      status === "authenticated" &&
      !onboardingNeeded &&
      pathname === "/login"
    ) {
      router.replace("/discover");
    }
  }, [
    status,
    requiresAgeVerification,
    requiresFaceKyc,
    requiresProfileSetup,
    kycReverifyRequired,
    kycReverifyReason,
    user?.id,
    pathname,
    router,
  ]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      profile,
      requiresAgeVerification,
      requiresFaceKyc,
      requiresProfileSetup,
      kycReverifyRequired,
      kycReverifyReason,
      refreshProfile,
      setSessionFromAuth,
      logout,
    }),
    [
      status,
      user,
      profile,
      requiresAgeVerification,
      requiresFaceKyc,
      requiresProfileSetup,
      kycReverifyRequired,
      kycReverifyReason,
      refreshProfile,
      setSessionFromAuth,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
