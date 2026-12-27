import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/button";
import { Alert, Badge } from "@/components/feedback";
import type { Profile } from "@/lib/auth-contract";
import { checkApiHealth } from "@/services/api-client";
import { WorkspaceShell } from "./workspace-shell";

const platformGrants = [
  { key: "platform:accounts:manage", label: "Mengelola status akun" },
  { key: "platform:roles:manage", label: "Mengelola keanggotaan organisasi" },
];

export async function SuperadminDashboard({ profile }: { profile: Profile }) {
  const connected = await checkApiHealth();
  const grants = platformGrants.filter(({ key }) =>
    profile.permissions.includes(key),
  );

  return (
    <WorkspaceShell role="superadmin" accountName={profile.display_name}>
      <header
        id="ringkasan-platform"
        tabIndex={-1}
        className="workspace-section space-y-3 border-b border-border pb-5"
      >
        <h1 className="font-display text-page tracking-tight">
          Ringkasan platform
        </h1>
        <p className="max-w-xl text-support">
          Periksa kesiapan layanan dan lihat kewenangan yang dimiliki akun
          platform ini.
        </p>
      </header>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(15rem,0.85fr)]">
        <section
          id="status-sistem"
          aria-labelledby="system-status-title"
          tabIndex={-1}
          className="workspace-section min-w-0 space-y-4 border-t border-border py-4"
        >
          <h2
            id="system-status-title"
            className="font-display text-2xl tracking-tight"
          >
            Status sistem
          </h2>
          <Alert tone={connected ? "success" : "warning"}>
            <strong>
              {connected ? "API terhubung" : "API tidak tersedia"}
            </strong>
          </Alert>
          <p className="text-sm text-support">
            Pemeriksaan koneksi API pada saat halaman ini dibuka.
          </p>
          <Button asChild variant="secondary">
            <Link href="/status" prefetch={false}>
              Buka status layanan <ArrowUpRight size={16} aria-hidden />
            </Link>
          </Button>
        </section>
        <section
          id="izin-sistem"
          aria-labelledby="system-permissions"
          tabIndex={-1}
          className="workspace-section min-w-0 space-y-3 border-t border-border py-4"
        >
          <h2
            id="system-permissions"
            className="font-display text-2xl tracking-tight"
          >
            Hak akses platform
          </h2>
          {grants.length ? (
            <ul className="divide-y divide-border border-y border-border">
              {grants.map(({ key, label }) => (
                <li
                  key={key}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <span className="text-sm font-bold">{label}</span>
                  <Badge tone="success">Diizinkan</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-support">
              Akun ini tidak memiliki izin pengelolaan platform.
            </p>
          )}
          <p className="text-sm text-support">
            Daftar ini menunjukkan izin akun saat ini.
          </p>
        </section>
      </div>
    </WorkspaceShell>
  );
}
