"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { LoadingState } from "@/components/feedback";
import { AlbumDirectory } from "./album-directory";
import {
  CatalogForm,
  ConfirmCatalogAction,
  DataProblem,
  textLink,
} from "./catalog-controls";
import { catalog, eventSchema, writeCatalog } from "./catalog-http";
import { EventFields, eventFields } from "./event-fields";
import { EventStatus } from "./event-status";
import { InvitationPanel } from "./invitation-panel";

export function EventDetails({
  eventId,
  admin,
  organizations,
}: {
  eventId: string;
  admin: boolean;
  organizations?: { id: string; name: string }[];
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
        ) : admin ? (
          <LoadingState>Memuat acara…</LoadingState>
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
        {!admin && (
          <Link href={directory} className={textLink}>
            Kembali ke daftar acara
          </Link>
        )}
        {admin && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-support">
            <EventStatus status={current.status} />
            <span>
              {organizations?.find(({ id }) => id === current.org_id)?.name}
            </span>
          </div>
        )}
        <h1
          className={`font-display tracking-tight [overflow-wrap:anywhere] ${admin ? "text-page" : "text-3xl"}`}
        >
          {current.title}
        </h1>
        {current.description && (
          <p className="text-support whitespace-pre-wrap [overflow-wrap:anywhere]">
            {current.description}
          </p>
        )}
        <nav
          aria-label="Bagian acara"
          className={
            admin
              ? "flex flex-wrap gap-x-5 border-t border-border pt-2"
              : "flex flex-wrap gap-x-5"
          }
        >
          <a href="#album" className={textLink}>
            Album
          </a>
          {admin && (
            <a href="#undangan" className={textLink}>
              Undangan
            </a>
          )}
          {admin && (
            <a href="#pengaturan" className={textLink}>
              Pengaturan
            </a>
          )}
        </nav>
      </header>
      <AlbumDirectory eventId={eventId} admin={admin} />
      {admin && (
        <InvitationPanel
          eventId={eventId}
          published={current.status === "published"}
        />
      )}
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
          <div className="border-t border-border pt-4">
            <ConfirmCatalogAction
              label="Hapus acara"
              title="Hapus acara?"
              submit="Hapus acara ini"
              success="Acara dihapus."
              description="Album, undangan, dan akses peserta pada acara ini akan ikut terhapus."
              run={() => writeCatalog(base, z.undefined(), "DELETE")}
              onSuccess={() => router.replace(directory)}
            />
          </div>
        </section>
      )}
    </div>
  );
}
