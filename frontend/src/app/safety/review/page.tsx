"use client";

import { Suspense } from "react";
import { SafetyReviewFormView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default function SafetyReviewPage() {
  return (
    <AppShell hideNav>
      <Suspense
        fallback={
          <div className="p-6 text-sm text-[#94A3B8]">Đang tải đánh giá...</div>
        }
      >
        <SafetyReviewFormView />
      </Suspense>
    </AppShell>
  );
}
