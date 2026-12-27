import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { AccountMenu } from "@/features/auth/account-menu";
import { SessionExpiry } from "@/features/auth/session-expiry";
import { WorkspaceTopbar } from "@/features/auth/workspace-topbar";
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

  return (
    <div className="shell space-y-5 py-4 pb-12 sm:py-7">
      <SessionExpiry expiresAt={profile.expires_at} />
      {admin ? (
        <WorkspaceTopbar
          title="Ruang kerja fotografi"
          accountName={profile.display_name}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-1.5">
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
      )}
      <CatalogProvider>
        {id ? (
          <EventDetails eventId={id} admin={admin} />
        ) : (
          <>
            {admin && (
              <Link href="/admin" className={textLink}>
                Area penyelenggara
              </Link>
            )}
            <h1
              className={`text-3xl tracking-tight ${admin ? "font-extrabold" : "font-display"}`}
            >
              {admin ? "Kelola acara" : "Acara saya"}
            </h1>
            <EventDirectory
              organizations={
                admin
                  ? profile.organizations.filter(({ role }) => role === "ADMIN")
                  : undefined
              }
            />
          </>
        )}
      </CatalogProvider>
    </div>
  );
}
