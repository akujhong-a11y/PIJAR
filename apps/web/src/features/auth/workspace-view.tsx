import { ArrowRight, Building2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { Portal, Profile } from "@/lib/auth-contract";

const accessLabels: Record<Portal, string> = {
  client: "CLIENT · Area peserta",
  admin: "ADMIN · Area penyelenggara organisasi",
  superadmin: "SUPERADMIN · Area superadmin",
};
const platformLabels: Record<string, string> = {
  "platform:accounts:manage": "Mengelola status akun",
  "platform:roles:manage": "Mengelola keanggotaan organisasi",
  "portal:superadmin": "Membuka area superadmin",
  "profile:read": "Melihat profil sendiri",
};
const sessionTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
const heading =
  "font-display text-4xl leading-tight tracking-tight md:text-6xl";
const subheading = "font-display text-2xl tracking-tight";

function PortalAccess({
  profile,
  current,
}: {
  profile: Profile;
  current?: Portal;
}) {
  if (!profile.portals.length)
    return <p className="text-sm text-support">Belum ada akses portal.</p>;
  const itemStyle = "inline-flex min-h-11 items-center gap-2 text-sm font-bold";
  return (
    <ul className="divide-y divide-border">
      {profile.portals.map((portal) => (
        <li key={portal}>
          {portal === current ? (
            <span className={itemStyle} aria-current="page">
              {accessLabels[portal]}
            </span>
          ) : (
            <Link
              prefetch={false}
              className={itemStyle + " underline-offset-4 hover:underline"}
              href={"/" + portal}
            >
              {accessLabels[portal]}
              <ArrowRight
                size={16}
                aria-hidden
                className="shrink-0 text-accent-ink"
              />
            </Link>
          )}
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
      <p className="py-3 text-sm text-support">
        Belum ada keanggotaan aktif untuk area ini.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border">
      {organizations.map((organization) => (
        <li key={organization.id} className="flex min-w-0 gap-4 py-5">
          <Building2
            size={20}
            aria-hidden
            className="mt-1 shrink-0 text-accent-ink"
          />
          <div className="min-w-0 space-y-2">
            <h3 className="break-words font-bold">{organization.name}</h3>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div>
                <dt className="text-support">Role organisasi</dt>
                <dd className="font-bold">{organization.role}</dd>
              </div>
              <div>
                <dt className="text-support">Status keanggotaan</dt>
                <dd>Aktif</dd>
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
    <dl className="grid gap-4 break-words text-sm sm:grid-cols-2">
      <div>
        <dt className="text-support">Nama</dt>
        <dd className="font-bold">{profile.display_name}</dd>
      </div>
      <div>
        <dt className="text-support">Email</dt>
        <dd>{profile.email}</dd>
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

function AccountProfile({ profile }: { profile: Profile }) {
  return (
    <>
      <h1 className={heading}>Profil saya</h1>
      <div className="grid gap-10 border-t border-border pt-7 lg:grid-cols-[1fr_0.78fr]">
        <section aria-labelledby="account-title" className="min-w-0 space-y-5">
          <h2 id="account-title" className={subheading}>
            Akun
          </h2>
          <div className="space-y-1 border-l-2 border-accent bg-surface px-5 py-4">
            <h3 className="font-bold">Hak akses aktif</h3>
            <PortalAccess profile={profile} />
          </div>
          <AccountDetails profile={profile} />
          <dl className="break-words text-sm">
            <dt className="text-support">ID akun</dt>
            <dd>{profile.id}</dd>
          </dl>
        </section>
        <section aria-labelledby="organizations-title" className="min-w-0">
          <h2 id="organizations-title" className={subheading}>
            Keanggotaan organisasi
          </h2>
          <MembershipList organizations={profile.organizations} />
        </section>
      </div>
    </>
  );
}

function ClientPortal({ profile }: { profile: Profile }) {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="space-y-3 border-b border-border pb-7">
        <h1 className={heading}>Area peserta</h1>
        <p className="break-words text-lg text-support">
          Selamat datang, {profile.display_name}.
        </p>
      </div>
      <section aria-labelledby="client-access" className="space-y-2">
        <h2 id="client-access" className={subheading}>
          Akses saya
        </h2>
        <PortalAccess profile={profile} current="client" />
      </section>
      <section
        aria-labelledby="client-account"
        className="space-y-4 border-t border-border pt-6"
      >
        <h2 id="client-account" className={subheading}>
          Informasi akun
        </h2>
        <AccountDetails profile={profile} />
      </section>
      {profile.organizations.length > 0 && (
        <section
          aria-labelledby="client-orgs"
          className="border-t border-border pt-6"
        >
          <h2 id="client-orgs" className={subheading}>
            Keanggotaan organisasi
          </h2>
          <MembershipList organizations={profile.organizations} />
        </section>
      )}
    </div>
  );
}

function AdminPortal({ profile }: { profile: Profile }) {
  const organizations = profile.organizations.filter(
    ({ role }) => role === "ADMIN",
  );
  return (
    <>
      <h1 className={heading}>Area penyelenggara</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_21rem]">
        <section
          aria-labelledby="admin-organization"
          className="min-w-0 border-t-2 border-primary pt-5"
        >
          <h2 id="admin-organization" className={subheading}>
            Organisasi yang Anda kelola
          </h2>
          <MembershipList organizations={organizations} />
        </section>
        <aside
          aria-labelledby="admin-access"
          className="min-w-0 space-y-4 border-l-2 border-accent bg-surface p-5"
        >
          <h2 id="admin-access" className={subheading}>
            Hak akses aktif
          </h2>
          <PortalAccess profile={profile} current="admin" />
          <AccountDetails profile={profile} />
        </aside>
      </div>
    </>
  );
}

function SuperadminPortal({ profile }: { profile: Profile }) {
  return (
    <>
      <div className="flex items-center gap-4 border-b border-border pb-6">
        <ShieldCheck
          size={29}
          aria-hidden
          className="shrink-0 text-accent-ink"
        />
        <h1 className={heading}>Area superadmin</h1>
      </div>
      <section aria-labelledby="system-permissions" className="min-w-0">
        <h2 id="system-permissions" className={subheading}>
          Izin sistem
        </h2>
        {profile.permissions.length ? (
          <dl className="mt-3 divide-y divide-border border-y border-border">
            {profile.permissions.map((permission) => (
              <div
                key={permission}
                className="grid gap-1 py-3 sm:grid-cols-[1fr_0.7fr]"
              >
                <dt className="break-words font-bold">
                  {platformLabels[permission] ?? permission}
                </dt>
                <dd className="break-all font-mono text-sm text-support">
                  {permission}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="py-3 text-sm text-support">
            Rincian izin tidak tersedia.
          </p>
        )}
      </section>
      <section
        aria-labelledby="system-account"
        className="grid gap-5 border-t border-border pt-5 md:grid-cols-[0.65fr_1fr]"
      >
        <div>
          <h2 id="system-account" className={subheading}>
            Akun dan akses
          </h2>
          <PortalAccess profile={profile} current="superadmin" />
        </div>
        <AccountDetails profile={profile} />
      </section>
    </>
  );
}

const portalViews = {
  client: ClientPortal,
  admin: AdminPortal,
  superadmin: SuperadminPortal,
};

export function WorkspaceView({
  profile,
  portal,
}: {
  profile: Profile;
  portal?: Portal;
}) {
  const View = portal ? portalViews[portal] : AccountProfile;
  return <View profile={profile} />;
}
