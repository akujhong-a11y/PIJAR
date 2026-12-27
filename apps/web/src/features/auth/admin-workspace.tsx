import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/button";
import { Badge } from "@/components/feedback";
import { CatalogProvider } from "@/features/catalog/catalog-controls";
import type { Profile } from "@/lib/auth-contract";
import { AdminOverview } from "./admin-overview";
import { WorkspaceShell } from "./workspace-shell";

export function AdminWorkspace({ profile }: { profile: Profile }) {
  const organizations = profile.organizations.filter(
    ({ role }) => role === "ADMIN",
  );

  return (
    <WorkspaceShell
      role="admin"
      accountName={profile.display_name}
      sidebar={
        organizations.length ? (
          <nav aria-label="Navigasi penyelenggara">
            <ul className="divide-y divide-border">
              {organizations.map(({ id, name }) => (
                <li key={id}>
                  <a
                    href={`#organisasi-${id}`}
                    className="inline-flex min-h-11 items-center py-2 text-sm font-bold [overflow-wrap:anywhere] hover:underline"
                  >
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : undefined
      }
    >
      <header className="space-y-4 border-b border-border pb-5">
        <h1 className="font-display text-page tracking-tight">
          Area penyelenggara
        </h1>
        <p className="max-w-xl text-support">
          Siapkan acara, tinjau album, dan bagikan akses kepada peserta dari
          ruang kerja organisasi Anda.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/admin/events#buat-acara" prefetch={false}>
              Buat acara <ArrowUpRight size={16} aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/admin/events" prefetch={false}>
              Kelola acara
            </Link>
          </Button>
        </div>
      </header>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(14rem,0.48fr)]">
        <CatalogProvider>
          <AdminOverview organizations={organizations} />
        </CatalogProvider>
        <section
          aria-labelledby="admin-organization"
          className="min-w-0 space-y-3"
        >
          <h2
            id="admin-organization"
            className="font-display text-2xl tracking-tight"
          >
            Organisasi yang Anda kelola
          </h2>
          {organizations.length ? (
            <ul className="divide-y divide-border border-y border-border">
              {organizations.map(({ id, name }) => (
                <li
                  key={id}
                  id={`organisasi-${id}`}
                  tabIndex={-1}
                  className="workspace-section space-y-1 py-3 [overflow-wrap:anywhere]"
                >
                  <h3 className="font-bold">{name}</h3>
                  <Badge tone="success">ADMIN aktif</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border-y border-border py-3 text-sm text-support">
              Keanggotaan ADMIN aktif tidak tersedia.
            </p>
          )}
        </section>
      </div>
    </WorkspaceShell>
  );
}
