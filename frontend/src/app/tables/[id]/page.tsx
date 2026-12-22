import { TableDetailView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default async function TableDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <TableDetailView tableId={id} />
    </AppShell>
  );
}
