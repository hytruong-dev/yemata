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
import type { AuthUser, UserProfile } from "@/lib/api/types";
import { ApiError } from "@/lib/api/types";
import { connectSocket, disconnectSocket } from "@/lib/socket";

type AuthStatus = "loading" | "anonymous" | "authenticated";

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  profile: UserProfile | null;
  requiresAgeVerification: boolean;
  /** Face Liveness Hard Gate — true when !user.isKycVerified */
  requiresFaceKyc: boolean;
  /** Age gate || Face KYC — must stay on /kyc */
  requiresOnboarding: boolean;
  refreshProfile: () => Promise<void>;
  setSessionFromAuth: (input: {
    user: AuthUser;
    requiresAgeVerification?: boolean;
    requiresFaceKyc?: boolean;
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

function needsFaceKyc(user: AuthUser, flag?: boolean) {
  return flag ?? !user.isKycVerified;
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

  const requiresOnboarding = requiresAgeVerification || requiresFaceKyc;

  const refreshProfile = React.useCallback(async () => {
    const me = await profileApi.me();
    // Adult18Guard only allows GET /profile/me when both age + face KYC pass.
    const isAdultVerified =
      typeof me.isAdultVerified === "boolean" ? me.isAdultVerified : true;
    const isKycVerified = Boolean(me.isKycVerified);
    setProfile({ ...me, isAdultVerified });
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
    });
    setRequiresAgeVerification(!isAdultVerified);
    setRequiresFaceKyc(!isKycVerified);
    setStatus("authenticated");
    if (isAdultVerified && isKycVerified) {
      try {
        connectSocket();
      } catch {
        // socket optional until token ready
      }
    }
  }, []);

  const setSessionFromAuth = React.useCallback(
    (input: {
      user: AuthUser;
      requiresAgeVerification?: boolean;
      requiresFaceKyc?: boolean;
      skipProfileRefresh?: boolean;
    }) => {
      const ageGate = needsAgeVerification(
        input.user,
        input.requiresAgeVerification,
      );
      const faceGate = needsFaceKyc(input.user, input.requiresFaceKyc);
      setUser(input.user);
      setRequiresAgeVerification(ageGate);
      setRequiresFaceKyc(faceGate);
      setStatus("authenticated");

      // Guard blocks /profile/me until both age + face KYC complete
      if (ageGate || faceGate) {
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
            setStatus("anonymous");
          }
          return;
        }

        // Hard Gate: age and/or face KYC missing — hydrate from JWT claims
        if (
          error.code === API_ERROR_CODES.AGE_VERIFICATION_REQUIRED ||
          error.code === API_ERROR_CODES.AUTH_KYC_REQUIRED
        ) {
          const fallbackUser = authUserFromAccessToken(token);
          if (!cancelled) {
            setUser(fallbackUser);
            setProfile(null);
            setRequiresAgeVerification(
              error.code === API_ERROR_CODES.AGE_VERIFICATION_REQUIRED ||
                !fallbackUser?.isAdultVerified,
            );
            setRequiresFaceKyc(
              error.code === API_ERROR_CODES.AUTH_KYC_REQUIRED ||
                !fallbackUser?.isKycVerified,
            );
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

    if (
      status === "authenticated" &&
      requiresOnboarding &&
      pathname !== "/kyc" &&
      !isKycHandoff
    ) {
      router.replace("/kyc");
      return;
    }

    if (
      status === "authenticated" &&
      !requiresOnboarding &&
      pathname === "/login"
    ) {
      router.replace("/discover");
    }
  }, [status, requiresOnboarding, pathname, router]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      profile,
      requiresAgeVerification,
      requiresFaceKyc,
      requiresOnboarding,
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
      requiresOnboarding,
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
