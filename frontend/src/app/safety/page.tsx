"use client";

import { Suspense } from "react";
import { SafetyHomeView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default function SafetyPage() {
  return (
    <AppShell hideNav>
      <Suspense
        fallback={
          <div className="p-6 text-sm text-[#94A3B8]">Đang tải an toàn...</div>
        }
      >
        <SafetyHomeView />
      </Suspense>
    </AppShell>
  );
}
