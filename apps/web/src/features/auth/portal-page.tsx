import Link from "next/link";
import { Button } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { PublicState } from "@/components/public-state";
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
    if (!portal) {
      return (
        <PublicState
          title="Profil tidak dapat dimuat"
          description="Layanan akun sedang tidak tersedia. Periksa status layanan atau coba buka kembali profil Anda."
        >
          <div className="flex flex-wrap gap-2">
            <form method="get" action="/profile">
              <Button type="submit">Buka ulang profil</Button>
            </form>
            <Button variant="secondary" asChild>
              <Link href="/status">Periksa status layanan</Link>
            </Button>
          </div>
        </PublicState>
      );
    }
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
