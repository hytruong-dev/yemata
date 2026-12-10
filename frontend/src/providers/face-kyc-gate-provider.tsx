"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  FaceLivenessScanner,
  KycQrHandoffCard,
} from "@/components/molecules";
import type { KycReverifyReason } from "@/lib/api/types";
import { faceKycMessage } from "@/lib/kyc-messages";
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
  const {
    requiresFaceKyc,
    kycReverifyRequired,
    kycReverifyReason,
    setSessionFromAuth,
    refreshProfile,
    requiresAgeVerification,
  } = useAuth();

  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState("camera");
  const [title, setTitle] = React.useState("Quét khuôn mặt xác thực người thật");
  const [message, setMessage] = React.useState(faceKycMessage({}));
  const [scannerKey, setScannerKey] = React.useState(0);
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

  const openFaceKyc = React.useCallback((options?: EnsureFaceKycOptions) => {
    const reason = options?.reason ?? kycReverifyReason;
    const reverify =
      options?.force ||
      kycReverifyRequired ||
      Boolean(reason) ||
      Boolean(options?.message);
    setTitle(
      options?.title ||
        (reverify
          ? "Xác thực lại khuôn mặt"
          : "Quét khuôn mặt xác thực người thật"),
    );
    setMessage(
      faceKycMessage({
        reverify,
        reason,
        fallback: options?.message,
      }),
    );
    setTab("camera");
    setScannerKey((k) => k + 1);
    setOpen(true);
  }, [kycReverifyReason, kycReverifyRequired]);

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
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) void finish(false);
          else setOpen(true);
        }}
      >
        <DialogContent
          showCloseButton
          className="max-h-[90dvh] overflow-y-auto border-[#1E3A6E] bg-[#050D1E] p-4 text-[#F8FAFC] sm:max-w-md"
        >
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-[#F8FAFC]">
              {title}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-[#94A3B8]">
              {message}
            </DialogDescription>
          </DialogHeader>

          <Alert className="border-[#38BDF8]/35 bg-[#071633] text-[#CBD5E1]">
            <AlertCircle className="size-4 text-[#38BDF8]" />
            <AlertDescription className="text-xs text-[#CBD5E1]">
              Chỉ dùng Camera trực tiếp — không chọn ảnh từ thư viện.
            </AlertDescription>
          </Alert>

          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <TabsList className="mb-3 grid w-full grid-cols-2 border border-[#1E3A6E] bg-[#0C1A36]">
              <TabsTrigger value="camera">Quét bằng Camera</TabsTrigger>
              <TabsTrigger value="qr">Quét QR điện thoại</TabsTrigger>
            </TabsList>
            <TabsContent value="camera" className="outline-none">
              <FaceLivenessScanner
                key={scannerKey}
                mode="authenticated"
                onCameraUnavailable={() => setTab("qr")}
                onSuccess={async (result) => {
                  if (result.user) {
                    setSessionFromAuth({
                      user: result.user,
                      requiresAgeVerification:
                        result.requiresAgeVerification ??
                        requiresAgeVerification,
                      requiresFaceKyc: false,
                      kycReverifyRequired: false,
                      kycReverifyReason: null,
                      skipProfileRefresh: true,
                    });
                  }
                  await finish(true);
                }}
              />
            </TabsContent>
            <TabsContent value="qr" className="outline-none">
              <KycQrHandoffCard
                onVerified={() => {
                  void finish(true);
                }}
              />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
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
