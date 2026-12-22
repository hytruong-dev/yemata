"use client";

import { Suspense } from "react";
import { ChooseVenueView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default function MatchPage() {
  return (
    <AppShell hideNav>
      <Suspense
        fallback={
          <div className="p-6 text-sm text-[#94A3B8]">Đang tải quán...</div>
        }
      >
        <ChooseVenueView />
      </Suspense>
    </AppShell>
  );
}
