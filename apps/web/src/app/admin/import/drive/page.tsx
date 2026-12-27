import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { Alert } from "@/components/feedback";
import { SessionExpiry } from "@/features/auth/session-expiry";
import { WorkspaceShell } from "@/features/auth/workspace-shell";
import { CatalogProvider } from "@/features/catalog/catalog-controls";
import { DriveWorkspace } from "@/features/drive/drive-workspace";
import { portalProfile } from "@/services/auth-client";

export default async function DrivePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await portalProfile("admin");
  if (!profile)
    return (
      <EmptyState
        title="Layanan akun tidak tersedia"
        description="Coba buka halaman lagi."
      />
    );
  const query = await searchParams;
  const eventId = z.uuid().safeParse(query.event).data;
  const albumId = z.uuid().safeParse(query.album).data;
  return (
    <WorkspaceShell
      role="admin"
      section="drive"
      accountName={profile.display_name}
    >
      <SessionExpiry expiresAt={profile.expires_at} />
      <header className="space-y-2 border-b border-border pb-4">
        <h1 className="font-display text-page tracking-tight">
          Import Google Drive
        </h1>
        <p className="text-support">
          Pilih tujuan sebelum meninjau foto. Hasil impor tetap privat hingga
          dibagikan.
        </p>
      </header>
      {(query.drive === "restart" || query.drive === "error") && (
        <Alert role="alert" tone="warning">
          Otorisasi Drive belum selesai. Pilih album dan hubungkan kembali.
        </Alert>
      )}
      <CatalogProvider>
        <DriveWorkspace initialEvent={eventId} initialAlbum={albumId} />
      </CatalogProvider>
    </WorkspaceShell>
  );
}
