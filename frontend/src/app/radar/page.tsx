import { GeoRadarPanel } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default function RadarPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-4xl px-4 py-6 lg:px-8">
        <GeoRadarPanel />
      </div>
    </AppShell>
  );
}

