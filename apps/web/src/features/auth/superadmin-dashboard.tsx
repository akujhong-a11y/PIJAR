import {
  Activity,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import type { Profile } from "@/lib/auth-contract";
import { checkApiHealth } from "@/services/api-client";
import { WorkspaceTopbar } from "./workspace-topbar";

const consoleLinks = [
  { href: "#ringkasan-platform", label: "Ringkasan", icon: LayoutDashboard },
  { href: "#status-sistem", label: "Status sistem", icon: Activity },
  { href: "#izin-sistem", label: "Hak akses", icon: ShieldCheck },
];

const platformGrants = [
  { key: "platform:accounts:manage", label: "Mengelola status akun" },
  { key: "platform:roles:manage", label: "Mengelola keanggotaan organisasi" },
];

export async function SuperadminDashboard({ profile }: { profile: Profile }) {
  const connected = await checkApiHealth();
  const StatusIcon = connected ? CircleCheck : CircleAlert;
  const grants = platformGrants.filter(({ key }) =>
    profile.permissions.includes(key),
  );

  return (
    <div className="shell py-4 sm:py-7">
      <div className="grid rounded-sm border border-border bg-surface lg:min-h-[27rem] lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside className="console-sidebar rounded-t-sm bg-primary px-4 py-3.5 text-canvas sm:px-5 lg:rounded-tr-none lg:rounded-l-sm lg:py-6">
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <ShieldCheck size={19} aria-hidden /> {profile.role}
          </p>
          <nav aria-label="Navigasi superadmin" className="mt-2 lg:mt-7">
            <ul className="flex flex-wrap gap-x-3 lg:grid lg:gap-1">
              {consoleLinks.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <a
                    href={href}
                    className="flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold underline-offset-4 hover:underline lg:px-2"
                  >
                    <Icon
                      size={17}
                      aria-hidden
                      className="hidden shrink-0 lg:block"
                    />
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        <div className="min-w-0">
          <WorkspaceTopbar
            title="Konsol platform"
            accountName={profile.display_name}
          />
          <div className="space-y-6 px-4 pt-5 pb-8 sm:px-6 lg:px-8 lg:pt-7">
            <header
              id="ringkasan-platform"
              tabIndex={-1}
              className="workspace-section space-y-1.5"
            >
              <h1 className="text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
                Ringkasan platform
              </h1>
              <p className="max-w-xl text-sm text-support">
                Koneksi API dan kewenangan platform akun Anda.
              </p>
            </header>
            <div className="grid border-y border-border xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <section
                id="status-sistem"
                aria-labelledby="system-status-title"
                tabIndex={-1}
                className="workspace-section space-y-3 py-5 xl:pr-6"
              >
                <h2
                  id="system-status-title"
                  className="text-base font-extrabold"
                >
                  Status sistem
                </h2>
                <div className="flex items-start gap-2.5">
                  <StatusIcon
                    size={21}
                    className="mt-0.5 shrink-0 text-accent-ink"
                    aria-hidden
                  />
                  <div>
                    <p className="text-sm font-bold">
                      {connected ? "API terhubung" : "API tidak tersedia"}
                    </p>
                    <p className="text-sm text-support">
                      Hasil pemeriksaan kesiapan API saat halaman dibuka.
                    </p>
                  </div>
                </div>
                <Link
                  href="/status"
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-bold underline underline-offset-4"
                >
                  Buka status layanan <ArrowUpRight size={16} aria-hidden />
                </Link>
              </section>
              <section
                id="izin-sistem"
                aria-labelledby="system-permissions"
                tabIndex={-1}
                className="workspace-section space-y-2 border-t border-border py-5 xl:border-t-0 xl:border-l xl:pl-6"
              >
                <h2
                  id="system-permissions"
                  className="text-base font-extrabold"
                >
                  Hak akses platform
                </h2>
                {grants.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {grants.map(({ key, label }) => (
                      <li
                        key={key}
                        className="flex items-center gap-2.5 py-2.5 text-sm font-semibold"
                      >
                        <ShieldCheck
                          size={17}
                          className="shrink-0 text-accent-ink"
                          aria-hidden
                        />
                        {label}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-support">
                    Tidak ada izin pengelolaan platform pada akun ini.
                  </p>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
