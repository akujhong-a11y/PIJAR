import { ChevronDown, CircleUserRound } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import type { Portal } from "@/lib/auth-contract";
import { portalProfile } from "@/services/auth-client";
import { LogoutButton } from "./logout-button";
import { SessionExpiry } from "./session-expiry";
import { WorkspaceView } from "./workspace-view";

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

  return (
    <section className="shell space-y-8 pb-14 pt-2 md:space-y-11">
      <SessionExpiry expiresAt={profile.expires_at} />
      <nav
        aria-label="Navigasi akun"
        className="flex items-center justify-between gap-4 border-b border-border py-2"
      >
        <Link
          href="/profile"
          prefetch={false}
          aria-current={portal ? undefined : "page"}
          className="inline-flex min-h-11 items-center text-sm font-bold underline-offset-4 hover:underline"
        >
          Profil saya
        </Link>
        <details className="relative">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-sm px-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
            <CircleUserRound size={18} aria-hidden />
            Menu akun
            <ChevronDown size={16} aria-hidden />
          </summary>
          <div className="absolute right-0 z-10 mt-2 w-[min(15rem,calc(100vw-3rem))] space-y-3 rounded-sm border border-border bg-surface p-4 shadow-sm">
            <p className="break-words text-sm font-bold">
              {profile.display_name}
            </p>
            <LogoutButton />
          </div>
        </details>
      </nav>
      <WorkspaceView profile={profile} portal={portal} />
    </section>
  );
}
