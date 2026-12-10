"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "@/providers/auth-provider";
import { FaceKycGateProvider } from "@/providers/face-kyc-gate-provider";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(makeQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <FaceKycGateProvider>
          {children}
          <Toaster theme="dark" position="top-center" richColors closeButton />
        </FaceKycGateProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
