import { Suspense } from "react";
import { DiscoverExploreView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default function DiscoverPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="p-6 text-sm text-[#94A3B8]">Đang tải khám phá...</div>
        }
      >
        <DiscoverExploreView />
      </Suspense>
    </AppShell>
  );
}
