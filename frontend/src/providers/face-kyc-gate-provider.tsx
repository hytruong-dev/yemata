"use client";

import * as React from "react";
import { KycFaceFlow } from "@/components/organisms/kyc-face-flow";
import type { KycReverifyReason } from "@/lib/api/types";
import { useAuth } from "@/providers/auth-provider";

export type EnsureFaceKycOptions = {
  /** Force open even when requiresFaceKyc is currently false (403 retry). */
  force?: boolean;
  reason?: KycReverifyReason | null;
  message?: string;
  title?: string;
};

type FaceKycGateValue = {
  ensureFaceKyc: (options?: EnsureFaceKycOptions) => Promise<boolean>;
  openFaceKyc: (options?: EnsureFaceKycOptions) => void;
};

const FaceKycGateContext = React.createContext<FaceKycGateValue | null>(null);

export function FaceKycGateProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { requiresFaceKyc, refreshProfile } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [flowKey, setFlowKey] = React.useState(0);
  const resolveRef = React.useRef<((ok: boolean) => void) | null>(null);

  const finish = React.useCallback(
    async (ok: boolean) => {
      if (ok) {
        await refreshProfile().catch(() => undefined);
      }
      setOpen(false);
      const resolve = resolveRef.current;
      resolveRef.current = null;
      resolve?.(ok);
    },
    [refreshProfile],
  );

  const openFaceKyc = React.useCallback((_options?: EnsureFaceKycOptions) => {
    setFlowKey((k) => k + 1);
    setOpen(true);
  }, []);

  const ensureFaceKyc = React.useCallback(
    (options?: EnsureFaceKycOptions) => {
      if (!options?.force && !requiresFaceKyc) {
        return Promise.resolve(true);
      }
      return new Promise<boolean>((resolve) => {
        resolveRef.current = resolve;
        openFaceKyc(options);
      });
    },
    [openFaceKyc, requiresFaceKyc],
  );

  const value = React.useMemo(
    () => ({ ensureFaceKyc, openFaceKyc }),
    [ensureFaceKyc, openFaceKyc],
  );

  return (
    <FaceKycGateContext.Provider value={value}>
      {children}
      {open ? (
        <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#050B18]">
          <KycFaceFlow
            key={flowKey}
            onLater={() => {
              void finish(false);
            }}
            onSuccess={() => {
              void finish(true);
            }}
          />
        </div>
      ) : null}
    </FaceKycGateContext.Provider>
  );
}

export function useFaceKycGate() {
  const ctx = React.useContext(FaceKycGateContext);
  if (!ctx) {
    throw new Error("useFaceKycGate must be used within FaceKycGateProvider");
  }
  return ctx;
}
