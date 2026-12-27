import { CalendarDays, CloudDownload, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AccountMenu } from "./account-menu";
import { WorkspaceSectionNav } from "./workspace-section-nav";

const adminLinks = [
  { key: "home", label: "Ringkasan", href: "/admin", icon: LayoutDashboard },
  { key: "events", label: "Acara", href: "/admin/events", icon: CalendarDays },
  {
    key: "drive",
    label: "Import Google Drive",
    href: "/admin/import/drive",
    icon: CloudDownload,
  },
] as const;

export function WorkspaceShell({
  role,
  section = "home",
  location,
  accountName,
  sidebar,
  children,
}: {
  role: "admin" | "superadmin";
  section?: (typeof adminLinks)[number]["key"];
  location?: string;
  accountName: string;
  sidebar?: ReactNode;
  children: ReactNode;
}) {
  const isAdmin = role === "admin";
  const home = isAdmin ? "/admin" : "/superadmin";
  const title = isAdmin ? "Ruang kerja fotografi" : "Konsol platform";
  const page = adminLinks.find(({ key }) => key === section);

  return (
    <div className="shell grid min-w-0 gap-5 py-4 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-8 lg:py-7">
      <aside
        aria-label={title}
        className="min-w-0 border-y border-border bg-paper px-3 py-3 sm:px-4 lg:self-start lg:border lg:p-4"
      >
        <p className="min-w-0 text-sm font-extrabold text-primary">
          {isAdmin ? "ADMIN organisasi" : "SUPERADMIN"}
        </p>
        {isAdmin ? (
          <nav aria-label="Navigasi ruang kerja" className="mt-2">
            <ul className="flex flex-wrap gap-x-1 gap-y-0.5 lg:grid lg:gap-1">
              {adminLinks.map(({ href, key, label, icon: Icon }) => (
                <li key={key}>
                  <Link
                    href={href}
                    prefetch={false}
                    aria-current={
                      section === key
                        ? location
                          ? "location"
                          : "page"
                        : undefined
                    }
                    className="flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm font-bold hover:bg-surface aria-[current=page]:bg-primary aria-[current=page]:text-surface aria-[current=location]:bg-primary aria-[current=location]:text-surface"
                  >
                    <Icon
                      size={17}
                      aria-hidden
                      className="hidden shrink-0 sm:block"
                    />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          <WorkspaceSectionNav />
        )}
        {sidebar && (
          <div className="mt-3 border-t border-border pt-2">{sidebar}</div>
        )}
      </aside>
      <div className="min-w-0 space-y-5">
        <div className="workspace-topbar py-1.5">
          <nav aria-label="Lokasi halaman" className="min-w-0">
            <ol className="flex flex-wrap items-center gap-x-2 text-sm text-support">
              <li>
                {section === "home" ? (
                  <span aria-current="page" className="font-bold text-primary">
                    {title}
                  </span>
                ) : (
                  <Link
                    href={home}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center underline underline-offset-4"
                  >
                    {title}
                  </Link>
                )}
              </li>
              {section !== "home" && page && (
                <li>
                  <span aria-hidden className="me-2">
                    /
                  </span>
                  {location ? (
                    <Link
                      href={page.href}
                      className="inline-flex min-h-11 items-center underline underline-offset-4"
                    >
                      Daftar acara
                    </Link>
                  ) : (
                    <span
                      aria-current="page"
                      className="font-bold text-primary"
                    >
                      {page.label}
                    </span>
                  )}
                </li>
              )}
              {location && (
                <li aria-current="page" className="font-bold text-primary">
                  <span aria-hidden className="me-2">
                    /
                  </span>
                  {location}
                </li>
              )}
            </ol>
          </nav>
          <AccountMenu name={accountName} />
        </div>
        {children}
      </div>
    </div>
  );
}
