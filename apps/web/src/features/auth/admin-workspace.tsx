import Link from "next/link";
import { Building2, Check, ChevronRight } from "lucide-react";
import type { Profile } from "@/lib/auth-contract";
import { WorkspaceTopbar } from "./workspace-topbar";

export function AdminWorkspace({ profile }: { profile: Profile }) {
  const organizations = profile.organizations.filter(
    ({ role }) => role === "ADMIN",
  );

  return (
    <div className="shell py-4 sm:py-7">
      <div className="border-t-2 border-primary">
        <WorkspaceTopbar
          title="Ruang kerja fotografi"
          accountName={profile.display_name}
        />
        <div className="grid border-b border-border md:min-h-[20rem] md:grid-cols-[minmax(12rem,0.31fr)_minmax(0,1fr)]">
          <aside className="min-w-0 border-b border-border bg-paper px-4 py-4 sm:px-6 md:border-r md:border-b-0 md:pt-6">
            <p className="flex items-center gap-2 text-sm font-extrabold">
              <Building2
                size={18}
                className="shrink-0 text-accent-ink"
                aria-hidden
              />
              Organisasi
            </p>
            <nav aria-label="Navigasi penyelenggara" className="mt-2">
              <ul className="divide-y divide-border">
                {organizations.map(({ id, name }) => (
                  <li key={id}>
                    <a
                      href={`#organisasi-${id}`}
                      className="flex min-h-11 items-center justify-between gap-2 py-2 text-sm font-semibold underline-offset-4 hover:underline"
                    >
                      <span className="[overflow-wrap:anywhere]">{name}</span>
                      <ChevronRight
                        size={17}
                        className="shrink-0 text-accent-ink"
                        aria-hidden
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
          <div className="min-w-0 space-y-6 px-4 pt-5 pb-8 sm:px-6 lg:px-8 lg:pt-7">
            <header className="space-y-1.5">
              <p className="text-sm font-bold text-accent-ink">
                ADMIN organisasi
              </p>
              <h1 className="text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
                Area penyelenggara
              </h1>
              <Link
                href="/admin/events"
                className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
              >
                Kelola acara
              </Link>
              <Link
                href="/admin/import/drive"
                className="ml-5 inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
              >
                Import Google Drive
              </Link>
            </header>
            <section aria-labelledby="admin-organization" className="space-y-3">
              <div className="space-y-1.5">
                <h2
                  id="admin-organization"
                  className="text-base font-extrabold"
                >
                  Organisasi yang Anda kelola
                </h2>
                <p className="text-sm text-support">
                  Akses penyelenggara berlaku pada organisasi dengan keanggotaan
                  ADMIN aktif.
                </p>
              </div>
              {organizations.length > 0 ? (
                <ul className="divide-y divide-border border-y border-border">
                  {organizations.map(({ id, name, role }) => (
                    <li
                      key={id}
                      id={`organisasi-${id}`}
                      tabIndex={-1}
                      className="workspace-section grid gap-3 px-2 py-4 target:bg-paper sm:px-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
                    >
                      <h3 className="font-extrabold [overflow-wrap:anywhere]">
                        {name}
                      </h3>
                      <dl className="flex flex-wrap gap-x-7 gap-y-2 text-sm">
                        <div>
                          <dt className="text-support">Role organisasi</dt>
                          <dd className="font-bold">{role}</dd>
                        </div>
                        <div>
                          <dt className="text-support">Status keanggotaan</dt>
                          <dd className="flex items-center gap-1.5 font-bold">
                            <Check
                              size={15}
                              className="shrink-0 text-accent-ink"
                              aria-hidden
                            />
                            Aktif
                          </dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="border-y border-border py-4 text-sm text-support">
                  Keanggotaan ADMIN aktif tidak tersedia.
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
