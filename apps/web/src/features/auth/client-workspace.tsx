import { CatalogProvider } from "@/features/catalog/catalog-controls";
import { ClientEventList } from "@/features/client/client-event-list";
import { ClientShell } from "@/features/client/client-shell";
import type { Profile } from "@/lib/auth-contract";

export function ClientWorkspace({ profile }: { profile: Profile }) {
  return (
    <ClientShell profile={profile}>
      <header className="py-7 sm:py-10">
        <h1 className="font-display text-page tracking-tight">Acara saya</h1>
        <p className="mt-2 max-w-xl text-support">
          Buka acara yang telah diberikan akses kepada Anda untuk melihat album
          dan foto yang dibagikan penyelenggara.
        </p>
      </header>
      <CatalogProvider>
        <ClientEventList />
      </CatalogProvider>
    </ClientShell>
  );
}
