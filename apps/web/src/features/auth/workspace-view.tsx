import { ArrowRight, Building2 } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/feedback";
import type { Portal, Profile } from "@/lib/auth-contract";

const accessLabels: Record<Portal, string> = {
  client: "CLIENT · Area peserta",
  admin: "ADMIN · Area penyelenggara organisasi",
  superadmin: "SUPERADMIN · Area superadmin",
};
const sessionTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
const subheading = "font-display text-2xl leading-tight tracking-tight";

function PortalAccess({ portals }: { portals: Profile["portals"] }) {
  if (!portals.length)
    return (
      <p className="text-sm text-support">
        Belum ada area yang dapat dibuka dengan akun ini.
      </p>
    );
  const itemStyle =
    "flex min-h-11 items-center justify-between gap-3 py-2 text-sm font-bold";
  return (
    <ul className="divide-y divide-border">
      {portals.map((portal) => (
        <li key={portal}>
          <Link
            prefetch={false}
            className={
              itemStyle +
              " underline decoration-border underline-offset-4 hover:decoration-accent-ink"
            }
            href={"/" + portal}
          >
            {accessLabels[portal]}
            <ArrowRight
              size={16}
              aria-hidden
              className="shrink-0 text-accent-ink"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function MembershipList({
  organizations,
}: {
  organizations: Profile["organizations"];
}) {
  if (!organizations.length) {
    return (
      <p className="border-t border-border py-4 text-sm text-support">
        Akun ini belum memiliki keanggotaan organisasi yang aktif.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border border-y border-border">
      {organizations.map((organization) => (
        <li key={organization.id} className="flex min-w-0 gap-4 py-5">
          <Building2
            size={20}
            aria-hidden
            className="mt-1 shrink-0 text-accent-ink"
          />
          <div className="grid min-w-0 flex-1 gap-2 min-[68rem]:grid-cols-[minmax(0,1fr)_auto] min-[68rem]:gap-4">
            <h3 className="break-words font-bold">{organization.name}</h3>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div>
                <dt className="text-support">Role organisasi</dt>
                <dd className="font-bold">{organization.role}</dd>
              </div>
              <div>
                <dt className="text-support">Status keanggotaan</dt>
                <dd>
                  <Badge tone="success">Aktif</Badge>
                </dd>
              </div>
            </dl>
          </div>
        </li>
      ))}
    </ul>
  );
}

function AccountDetails({ profile }: { profile: Profile }) {
  return (
    <dl className="grid min-w-0 gap-4 break-words text-sm sm:grid-cols-2">
      <div>
        <dt className="text-support">Nama</dt>
        <dd className="font-bold">{profile.display_name}</dd>
      </div>
      <div>
        <dt className="text-support">Email</dt>
        <dd className="[overflow-wrap:anywhere]">{profile.email}</dd>
      </div>
      <div>
        <dt className="text-support">Role global</dt>
        <dd className="font-bold">{profile.role}</dd>
      </div>
      <div>
        <dt className="text-support">Sesi berakhir</dt>
        <dd>
          <time dateTime={profile.expires_at}>
            {sessionTime.format(new Date(profile.expires_at))} WIB
          </time>
        </dd>
      </div>
    </dl>
  );
}

export function AccountProfile({ profile }: { profile: Profile }) {
  return (
    <>
      <header className="space-y-2">
        <h1 className="font-display text-page tracking-tight">Profil saya</h1>
        <p className="text-support">
          Tinjau akses aktif, keanggotaan, dan sesi untuk akun Anda.
        </p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] lg:gap-12">
        <section aria-labelledby="account-title" className="min-w-0 space-y-5">
          <h2 id="account-title" className={subheading}>
            Akun
          </h2>
          <div className="space-y-2 border-y border-border bg-paper px-4 py-4 sm:px-5">
            <h3 className="text-sm font-bold text-accent-ink">
              Hak akses aktif
            </h3>
            <PortalAccess portals={profile.portals} />
          </div>
          <AccountDetails profile={profile} />
          <dl className="break-words border-t border-border pt-4 text-sm">
            <dt className="text-support">ID akun</dt>
            <dd className="font-mono [overflow-wrap:anywhere]">{profile.id}</dd>
          </dl>
        </section>
        <section
          aria-labelledby="organizations-title"
          className="min-w-0 space-y-5"
        >
          <h2 id="organizations-title" className={subheading}>
            Keanggotaan organisasi
          </h2>
          <MembershipList organizations={profile.organizations} />
        </section>
      </div>
    </>
  );
}
