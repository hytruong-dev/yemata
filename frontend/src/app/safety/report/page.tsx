"use client";

import { Suspense } from "react";
import { SafetyReportView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default function SafetyReportPage() {
  return (
    <AppShell hideNav>
      <Suspense
        fallback={
          <div className="p-6 text-sm text-[#94A3B8]">Đang tải báo cáo...</div>
        }
      >
        <SafetyReportView />
      </Suspense>
    </AppShell>
  );
}
