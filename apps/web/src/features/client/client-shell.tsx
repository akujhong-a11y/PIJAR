import Link from "next/link";
import type { ReactNode } from "react";
import { AccountMenu } from "@/features/auth/account-menu";
import type { Profile } from "@/lib/auth-contract";

export function ClientShell({
  profile,
  detail = false,
  children,
}: {
  profile: Profile;
  detail?: boolean;
  children: ReactNode;
}) {
  const hasDirectory = profile.portals.includes("client");
  return (
    <div className="shell pb-12">
      <div className="workspace-topbar py-1.5">
        <nav aria-label="Navigasi peserta" className="min-w-0">
          {hasDirectory ? (
            <Link
              href="/client/events"
              prefetch={false}
              aria-current={detail ? undefined : "page"}
              className="inline-flex min-h-11 items-center font-extrabold underline decoration-accent-ink underline-offset-4"
            >
              Acara saya
            </Link>
          ) : (
            <p className="text-sm font-extrabold">Dokumentasi acara</p>
          )}
        </nav>
        <AccountMenu name={profile.display_name} />
      </div>
      {children}
    </div>
  );
}
