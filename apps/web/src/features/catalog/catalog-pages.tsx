import { EmptyState } from "@/components/empty-state";
import { ClientWorkspace } from "@/features/auth/client-workspace";
import { SessionExpiry } from "@/features/auth/session-expiry";
import { WorkspaceShell } from "@/features/auth/workspace-shell";
import { ClientEventDetail } from "@/features/client/client-event-detail";
import { ClientShell } from "@/features/client/client-shell";
import { portalProfile } from "@/services/auth-client";
import { CatalogProvider } from "./catalog-controls";
import { EventDetails } from "./event-details";
import { EventDirectory } from "./event-directory";

export async function CatalogPage({
  admin,
  id,
}: {
  admin: boolean;
  id?: string;
}) {
  // An explicit event invitation can grant a platform account participant access to that event.
  const profile = await portalProfile(
    admin ? "admin" : id ? undefined : "client",
  );
  if (!profile) {
    return (
      <EmptyState
        title="Layanan akun tidak tersedia"
        description="Coba buka halaman lagi sebentar."
      />
    );
  }

  if (admin) {
    const organizations = profile.organizations.filter(
      ({ role }) => role === "ADMIN",
    );
    return (
      <WorkspaceShell
        role="admin"
        section="events"
        location={id ? "Detail acara" : undefined}
        accountName={profile.display_name}
      >
        <SessionExpiry expiresAt={profile.expires_at} />
        <CatalogProvider>
          {id ? (
            <EventDetails eventId={id} admin organizations={organizations} />
          ) : (
            <>
              <header className="space-y-2 border-b border-border pb-4">
                <h1 className="font-display text-page tracking-tight">
                  Kelola acara
                </h1>
                <p className="text-support">
                  Temukan acara organisasi, kelola album, atau siapkan draf
                  baru.
                </p>
              </header>
              <EventDirectory organizations={organizations} />
            </>
          )}
        </CatalogProvider>
      </WorkspaceShell>
    );
  }

  if (id) {
    return (
      <ClientShell profile={profile} detail>
        <SessionExpiry expiresAt={profile.expires_at} />
        <CatalogProvider>
          <ClientEventDetail
            key={profile.id}
            eventId={id}
            participantId={profile.id}
            hasDirectory={profile.portals.includes("client")}
          />
        </CatalogProvider>
      </ClientShell>
    );
  }
  return (
    <>
      <SessionExpiry expiresAt={profile.expires_at} />
      <ClientWorkspace profile={profile} />
    </>
  );
}
