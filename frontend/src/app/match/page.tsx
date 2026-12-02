"use client";

import { Suspense } from "react";
import { MatchMidpointView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default function MatchPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="p-6 text-sm text-[#94A3B8]">Đang tải match...</div>
        }
      >
        <MatchMidpointView />
      </Suspense>
    </AppShell>
  );
}
