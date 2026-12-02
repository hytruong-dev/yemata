"use client";

import { useQuery } from "@tanstack/react-query";
import { GeoRadarPanel } from "@/components/organisms";
import { AppShell } from "@/components/templates";
import { discoveryApi } from "@/lib/api";

export default function RadarPage() {
  const feedQuery = useQuery({
    queryKey: ["discovery", "feed", "radar"],
    queryFn: () => discoveryApi.feed({ limit: 30 }),
    retry: false,
  });

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-4xl px-4 py-6 lg:px-8">
        <GeoRadarPanel
          candidates={feedQuery.data?.candidates}
          tables={feedQuery.data?.nearbyGroupTables}
        />
      </div>
    </AppShell>
  );
}
