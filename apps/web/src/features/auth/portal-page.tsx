import { EmptyState } from "@/components/empty-state";
import type { Portal } from "@/lib/auth-contract";
import { portalProfile } from "@/services/auth-client";
import { AccountMenu } from "./account-menu";
import { AdminWorkspace } from "./admin-workspace";
import { ClientWorkspace } from "./client-workspace";
import { SessionExpiry } from "./session-expiry";
import { SuperadminDashboard } from "./superadmin-dashboard";
import { AccountProfile } from "./workspace-view";

const portalViews = {
  superadmin: SuperadminDashboard,
  admin: AdminWorkspace,
  client: ClientWorkspace,
};

export async function PortalPage({ portal }: { portal?: Portal }) {
  const profile = await portalProfile(portal);
  if (!profile) {
    return (
      <EmptyState
        title="Layanan akun tidak tersedia"
        description="Coba buka halaman lagi sebentar."
      />
    );
  }

  const View = portal ? portalViews[portal] : null;
  return (
    <>
      <SessionExpiry expiresAt={profile.expires_at} />
      {View ? (
        <View profile={profile} />
      ) : (
        <div className="shell space-y-6 pt-2 pb-14 sm:space-y-8">
          <nav
            aria-label="Navigasi akun"
            className="flex justify-end border-b border-border py-2"
          >
            <AccountMenu name={profile.display_name} onProfilePage />
          </nav>
          <AccountProfile profile={profile} />
        </div>
      )}
    </>
  );
}
