import Link from "next/link";
import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { SessionExpiry } from "@/features/auth/session-expiry";
import { WorkspaceTopbar } from "@/features/auth/workspace-topbar";
import { CatalogProvider, textLink } from "@/features/catalog/catalog-controls";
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
    <div className="shell space-y-5 py-4 pb-12 sm:py-7">
      <SessionExpiry expiresAt={profile.expires_at} />
      <WorkspaceTopbar
        title="Ruang kerja fotografi"
        accountName={profile.display_name}
      />
      <Link href="/admin/events" className={textLink}>
        Kelola acara
      </Link>
      <h1 className="text-3xl font-extrabold tracking-tight">
        Import Google Drive
      </h1>
      {(query.drive === "restart" || query.drive === "error") && (
        <p role="alert">
          Otorisasi Drive belum selesai. Pilih album dan hubungkan kembali.
        </p>
      )}
      <CatalogProvider>
        <DriveWorkspace initialEvent={eventId} initialAlbum={albumId} />
      </CatalogProvider>
    </div>
  );
}
