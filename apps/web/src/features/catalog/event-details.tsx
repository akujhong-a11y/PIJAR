"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { AlbumDirectory } from "./album-directory";
import { CatalogForm, DataProblem, textLink } from "./catalog-controls";
import { catalog, eventSchema, writeCatalog } from "./catalog-http";
import { EventFields, eventFields, eventLabels } from "./event-fields";
import { InvitationPanel } from "./invitation-panel";

export function EventDetails({
  eventId,
  admin,
}: {
  eventId: string;
  admin: boolean;
}) {
  const router = useRouter();
  const base = `events/${eventId}`;
  const path = `${base}?scope=${admin ? "managed" : "participant"}`;
  const event = useQuery({
    queryKey: ["catalog", path],
    queryFn: () => catalog(path, eventSchema),
  });
  const directory = admin ? "/admin/events" : "/client/events";
  if (!event.data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold">Detail acara</h1>
        <Link href={directory} className={textLink}>
          Kembali ke daftar acara
        </Link>
        {event.isError ? (
          <DataProblem error={event.error} retry={() => void event.refetch()} />
        ) : (
          <p role="status">Memuat acara…</p>
        )}
      </div>
    );
  }
  const current = event.data;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href={directory} className={textLink}>
          Kembali ke daftar acara
        </Link>
        <h1
          className={`text-3xl tracking-tight [overflow-wrap:anywhere] ${admin ? "font-extrabold" : "font-display"}`}
        >
          {current.title}
        </h1>
        {admin && (
          <p className="text-sm font-bold text-accent-ink">
            {eventLabels[current.status]}
          </p>
        )}
        {current.description && (
          <p className="text-support whitespace-pre-wrap [overflow-wrap:anywhere]">
            {current.description}
          </p>
        )}
        <nav aria-label="Bagian acara" className="flex flex-wrap gap-x-5">
          {admin && (
            <a href="#pengaturan" className={textLink}>
              Pengaturan
            </a>
          )}
          <a href="#album" className={textLink}>
            Album
          </a>
          {admin && (
            <a href="#undangan" className={textLink}>
              Undangan
            </a>
          )}
        </nav>
      </header>
      {admin && (
        <section
          id="pengaturan"
          tabIndex={-1}
          aria-labelledby="settings-title"
          className="workspace-section space-y-4 border-t border-border pt-5"
        >
          <h2 id="settings-title" className="text-xl font-extrabold">
            Pengaturan acara
          </h2>
          <div className="max-w-xl">
            <CatalogForm
              submit="Simpan acara"
              success="Acara diperbarui."
              run={(values) =>
                writeCatalog(base, eventSchema, "PATCH", {
                  ...eventFields(values),
                  status: values.get("status"),
                })
              }
            >
              <EventFields event={current} />
            </CatalogForm>
          </div>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold underline">
              Hapus acara
            </summary>
            <CatalogForm
              submit="Hapus acara ini"
              success="Acara dihapus."
              run={() => writeCatalog(base, z.undefined(), "DELETE")}
              onSuccess={() => router.replace(directory)}
            >
              <p>
                Album, undangan, dan akses peserta pada acara ini akan ikut
                terhapus.
              </p>
            </CatalogForm>
          </details>
        </section>
      )}
      <AlbumDirectory eventId={eventId} admin={admin} />
      {admin && (
        <InvitationPanel
          eventId={eventId}
          published={current.status === "published"}
        />
      )}
    </div>
  );
}
