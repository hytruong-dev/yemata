"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { authApi, authStorage, profileApi } from "@/lib/api";
import type { AuthUser, UserProfile } from "@/lib/api/types";
import { ApiError } from "@/lib/api/types";
import { connectSocket, disconnectSocket } from "@/lib/socket";

type AuthStatus = "loading" | "anonymous" | "authenticated";

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  profile: UserProfile | null;
  requiresAgeVerification: boolean;
  refreshProfile: () => Promise<void>;
  setSessionFromAuth: (input: {
    user: AuthUser;
    requiresAgeVerification?: boolean;
  }) => void;
  logout: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

const PUBLIC_PATHS = new Set(["/login"]);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [status, setStatus] = React.useState<AuthStatus>("loading");
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [requiresAgeVerification, setRequiresAgeVerification] =
    React.useState(false);

  const refreshProfile = React.useCallback(async () => {
    const me = await profileApi.me();
    setProfile(me);
    setUser({
      id: me.id,
      phone: me.phone,
      email: me.email,
      displayName: me.displayName,
      isKycVerified: me.isKycVerified,
      trustScore: me.trustScore,
      accountStatus: me.accountStatus as AuthUser["accountStatus"],
      subscriptionTier: me.subscriptionTier as AuthUser["subscriptionTier"],
      isAdultVerified: me.isAdultVerified,
    });
    setRequiresAgeVerification(!me.isAdultVerified);
    setStatus("authenticated");
    try {
      connectSocket();
    } catch {
      // socket optional until token ready
    }
  }, []);

  const setSessionFromAuth = React.useCallback(
    (input: { user: AuthUser; requiresAgeVerification?: boolean }) => {
      setUser(input.user);
      setRequiresAgeVerification(
        input.requiresAgeVerification ?? !input.user.isAdultVerified,
      );
      setStatus("authenticated");
      try {
        connectSocket();
      } catch {
        // ignore
      }
      void refreshProfile().catch(() => {
        // profile may fail until age verified
      });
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
        if (error instanceof ApiError && error.status === 401) {
          authStorage.clear();
          if (!cancelled) setStatus("anonymous");
          return;
        }
        // Age gate APIs may reject before verify-age-kyc; keep token and mark needs KYC
        if (error instanceof ApiError && error.code === "AUTH_AGE_VERIFICATION_REQUIRED") {
          if (!cancelled) {
            setStatus("authenticated");
            setRequiresAgeVerification(true);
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

    const isPublic = PUBLIC_PATHS.has(pathname) || pathname.startsWith("/safety/share");

    if (status === "anonymous" && !isPublic) {
      router.replace("/login");
      return;
    }

    if (status === "authenticated" && requiresAgeVerification && pathname !== "/kyc") {
      router.replace("/kyc");
      return;
    }

    if (
      status === "authenticated" &&
      !requiresAgeVerification &&
      (pathname === "/login" || pathname === "/kyc")
    ) {
      // allow staying on kyc to edit profile; only bounce login
      if (pathname === "/login") router.replace("/discover");
    }
  }, [status, requiresAgeVerification, pathname, router]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      profile,
      requiresAgeVerification,
      refreshProfile,
      setSessionFromAuth,
      logout,
    }),
    [
      status,
      user,
      profile,
      requiresAgeVerification,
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
