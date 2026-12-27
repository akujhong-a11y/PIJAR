"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LoadingState } from "@/components/feedback";
import {
  DataProblem,
  Field,
  fieldClass,
} from "@/features/catalog/catalog-controls";
import {
  albumSchema,
  catalog,
  eventSchema,
  pageSchema,
} from "@/features/catalog/catalog-http";
import { EventStatus } from "@/features/catalog/event-status";
import { drive, jobSchema } from "@/features/drive/drive-http";
import {
  batchSchema,
  photoRequest,
  photoSchema,
} from "@/features/photos/photo-http";

const jobStatus = {
  receiving: "Menerima file",
  queued: "Dalam antrean",
  running: "Sedang diproses",
  succeeded: "Selesai",
  partial: "Selesai sebagian",
  failed: "Gagal",
};

function AlbumSnapshot({
  eventId,
  albumId,
}: {
  eventId: string;
  albumId: string;
}) {
  const base = `albums/${albumId}`;
  const photos = useQuery({
    queryKey: ["dashboard-photos", albumId],
    queryFn: () =>
      photoRequest(
        `${base}/photos?scope=managed&limit=12`,
        pageSchema(photoSchema),
      ),
  });
  const uploads = useQuery({
    queryKey: ["dashboard-uploads", albumId],
    queryFn: () =>
      photoRequest(`${base}/uploads?limit=1`, pageSchema(batchSchema)),
  });
  const imports = useQuery({
    queryKey: ["dashboard-drive", albumId],
    queryFn: () => drive(`${base}/imports?limit=1`, pageSchema(jobSchema)),
  });
  const upload = uploads.data?.items[0];
  const imported = imports.data?.items[0];
  return (
    <div className="space-y-3 border-t border-border pt-3">
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-support">Foto siap</dt>
          <dd className="font-bold">
            {photos.data
              ? `${photos.data.items.length}${photos.data.next ? "+" : ""} foto`
              : photos.isError
                ? "Tidak tersedia"
                : "Memuat…"}
          </dd>
        </div>
        <div>
          <dt className="text-support">Unggahan tercatat</dt>
          <dd className="font-bold">
            {upload
              ? jobStatus[upload.status]
              : uploads.data
                ? "Belum ada"
                : uploads.isError
                  ? "Tidak tersedia"
                  : "Memuat…"}
          </dd>
        </div>
        <div>
          <dt className="text-support">Impor Drive terakhir</dt>
          <dd className="font-bold">
            {imported
              ? jobStatus[imported.batch.status]
              : imports.data
                ? "Belum ada"
                : imports.isError
                  ? "Tidak tersedia"
                  : "Memuat…"}
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-x-4 text-sm font-bold">
        <Link
          href={`/admin/events/${eventId}#album-${albumId}`}
          prefetch={false}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Kelola album tujuan
        </Link>
        <Link
          href={`/admin/import/drive?event=${eventId}&album=${albumId}`}
          prefetch={false}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Buka riwayat impor
        </Link>
      </div>
    </div>
  );
}

function AlbumChooser({ eventId }: { eventId: string }) {
  const [albumId, setAlbum] = useState("");
  const albums = useQuery({
    queryKey: ["catalog", "dashboard-albums", eventId],
    queryFn: () =>
      catalog(
        `events/${eventId}/albums?scope=managed&limit=8`,
        pageSchema(albumSchema),
      ),
  });
  if (albums.isPending) return <LoadingState>Memuat album…</LoadingState>;
  if (albums.isError)
    return (
      <DataProblem error={albums.error} retry={() => void albums.refetch()} />
    );
  if (!albums.data.items.length)
    return (
      <p className="text-sm text-support">Acara ini belum mempunyai album.</p>
    );
  return (
    <div className="space-y-3">
      <Field label="Album pada acara terpilih">
        <select
          className={fieldClass}
          value={albumId}
          onChange={(event) => setAlbum(event.target.value)}
        >
          <option value="">Pilih album untuk memeriksa status</option>
          {albums.data.items.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </Field>
      {albums.data.next && (
        <p className="text-sm text-support">
          Buka detail acara untuk melihat album lainnya.
        </p>
      )}
      {albumId && (
        <AlbumSnapshot key={albumId} eventId={eventId} albumId={albumId} />
      )}
    </div>
  );
}

export function AdminOverview({
  organizations,
}: {
  organizations: { id: string; name: string }[];
}) {
  const [eventId, setEvent] = useState("");
  const events = useQuery({
    queryKey: ["catalog", "dashboard-events"],
    queryFn: () =>
      catalog("events?scope=managed&limit=5", pageSchema(eventSchema)),
  });
  const selected = events.data?.items.find(({ id }) => id === eventId);
  return (
    <section
      aria-labelledby="managed-events-heading"
      className="min-w-0 space-y-4"
    >
      <h2
        id="managed-events-heading"
        className="font-display text-2xl tracking-tight"
      >
        Acara yang Anda kelola
      </h2>
      {events.isPending && <LoadingState>Memuat acara…</LoadingState>}
      {events.isError && (
        <DataProblem error={events.error} retry={() => void events.refetch()} />
      )}
      {events.data &&
        (events.data.items.length ? (
          <>
            <ul className="divide-y divide-border border-y border-border">
              {events.data.items.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/admin/events/${event.id}`}
                      prefetch={false}
                      className="inline-flex min-h-11 items-center gap-2 font-bold [overflow-wrap:anywhere] hover:underline"
                    >
                      {event.title}{" "}
                      <ArrowUpRight
                        size={16}
                        aria-hidden
                        className="shrink-0"
                      />
                    </Link>
                    <p className="text-sm text-support">
                      {
                        organizations.find(({ id }) => id === event.org_id)
                          ?.name
                      }
                    </p>
                  </div>
                  <EventStatus status={event.status} />
                </li>
              ))}
            </ul>
            <div className="space-y-3 bg-paper p-4 sm:p-5">
              <h3 className="font-extrabold">Pantau album</h3>
              <Field label="Acara di ringkasan">
                <select
                  className={fieldClass}
                  value={eventId}
                  onChange={(event) => setEvent(event.target.value)}
                >
                  <option value="">Pilih acara</option>
                  {events.data.items.map(({ id, title }) => (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  ))}
                </select>
              </Field>
              {selected && (
                <>
                  <p className="text-sm text-support">
                    {selected.status === "published"
                      ? "Acara terbit. Kelola undangan untuk memberi peserta akses."
                      : "Undangan baru tersedia setelah acara terbit."}
                  </p>
                  <AlbumChooser key={selected.id} eventId={selected.id} />
                </>
              )}
            </div>
          </>
        ) : (
          <p className="border-y border-border py-4 text-support">
            Belum ada acara. Buat draf untuk mulai menyiapkan album.
          </p>
        ))}
    </section>
  );
}
