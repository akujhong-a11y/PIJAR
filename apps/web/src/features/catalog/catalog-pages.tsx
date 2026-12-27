import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { AccountMenu } from "@/features/auth/account-menu";
import { SessionExpiry } from "@/features/auth/session-expiry";
import { WorkspaceShell } from "@/features/auth/workspace-shell";
import { portalProfile } from "@/services/auth-client";
import { CatalogProvider } from "./catalog-controls";
import { textLink } from "./catalog-style";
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

  return (
    <div className="shell space-y-5 py-4 pb-12 sm:py-7">
      <SessionExpiry expiresAt={profile.expires_at} />
      <div className="workspace-topbar py-1.5">
        <nav
          aria-label="Navigasi acara peserta"
          className="flex flex-wrap gap-x-4"
        >
          {profile.portals.includes("client") && (
            <Link href="/client" className={textLink}>
              Area peserta
            </Link>
          )}
        </nav>
        <AccountMenu name={profile.display_name} />
      </div>
      <CatalogProvider>
        {id ? (
          <EventDetails eventId={id} admin={false} />
        ) : (
          <>
            <h1 className="text-3xl tracking-tight font-display">Acara saya</h1>
            <EventDirectory />
          </>
        )}
      </CatalogProvider>
    </div>
  );
}
