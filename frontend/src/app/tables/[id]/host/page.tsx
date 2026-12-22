import { TableHostView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default async function TableHostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <TableHostView tableId={id} />
    </AppShell>
  );
}
