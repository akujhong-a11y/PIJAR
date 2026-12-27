"use client";

import { Activity, LayoutDashboard, ShieldCheck } from "lucide-react";
import { useSyncExternalStore } from "react";

const overview = "#ringkasan-platform";
const links = [
  { href: overview, label: "Ringkasan", icon: LayoutDashboard },
  { href: "#status-sistem", label: "Status sistem", icon: Activity },
  { href: "#izin-sistem", label: "Hak akses", icon: ShieldCheck },
];

function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

export function WorkspaceSectionNav() {
  const section = useSyncExternalStore(
    subscribe,
    () => window.location.hash || overview,
    () => overview,
  );
  return (
    <nav aria-label="Navigasi superadmin" className="mt-2">
      <ul className="flex flex-wrap gap-x-1 gap-y-0.5 lg:grid lg:gap-1">
        {links.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <a
              href={href}
              aria-current={section === href ? "location" : undefined}
              className="flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm font-bold hover:bg-surface aria-[current=location]:bg-primary aria-[current=location]:text-surface"
            >
              <Icon
                size={17}
                aria-hidden
                className="hidden shrink-0 sm:block"
              />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
