"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { LoadingState } from "@/components/feedback";
import {
  DataProblem,
  Field,
  PageControls,
  fieldClass,
  textLink,
  useCursor,
} from "@/features/catalog/catalog-controls";
import {
  albumSchema,
  catalog,
  eventSchema,
  pageSchema,
} from "@/features/catalog/catalog-http";
import { DriveAlbum } from "./drive-album";

export function DriveWorkspace({
  initialEvent,
  initialAlbum,
}: {
  initialEvent?: string;
  initialAlbum?: string;
}) {
  const [eventId, setEvent] = useState(initialEvent ?? "");
  const cursor = useCursor();
  const events = useQuery({
    queryKey: ["drive-destination-events", cursor.after],
    placeholderData: keepPreviousData,
    queryFn: () =>
      catalog(
        `events?scope=managed&limit=25${cursor.query}`,
        pageSchema(eventSchema),
      ),
  });
  const directEvent = useQuery({
    queryKey: ["drive-destination-event", eventId],
    queryFn: () => catalog(`events/${eventId}?scope=managed`, eventSchema),
    enabled: Boolean(eventId),
  });
  const choices = events.data?.items ?? [];

  return (
    <div className="space-y-6">
      {events.isPending && <LoadingState>Memuat acara…</LoadingState>}
      {events.isError && (
        <DataProblem error={events.error} retry={() => void events.refetch()} />
      )}
      {events.isSuccess && (
        <div className="space-y-4 border border-border bg-paper p-3 sm:p-5">
          <h2 className="font-display text-2xl tracking-tight">
            Tujuan import
          </h2>
          <div className="max-w-xl">
            <Field label="Acara">
              <select
                className={fieldClass}
                value={eventId}
                onChange={(e) => setEvent(e.target.value)}
              >
                <option value="">Pilih acara yang Anda kelola</option>
                {directEvent.data &&
                  !choices.some(({ id }) => id === directEvent.data.id) && (
                    <option value={directEvent.data.id}>
                      {directEvent.data.title}
                    </option>
                  )}
                {choices.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {!choices.length && !cursor.after && (
            <p className="text-sm text-support">
              Buat acara dengan album sebelum mengimpor foto.
            </p>
          )}
          <PageControls
            cursor={cursor}
            next={events.data.next}
            disabled={events.isFetching}
          />
          {directEvent.isError && (
            <DataProblem
              error={directEvent.error}
              retry={() => void directEvent.refetch()}
            />
          )}
          {eventId &&
            !directEvent.isError &&
            (choices.some(({ id }) => id === eventId) ||
              directEvent.isSuccess) && (
              <AlbumDestination
                key={eventId}
                eventId={eventId}
                initialAlbum={
                  eventId === initialEvent ? initialAlbum : undefined
                }
              />
            )}
        </div>
      )}
    </div>
  );
}

function AlbumDestination({
  eventId,
  initialAlbum,
}: {
  eventId: string;
  initialAlbum?: string;
}) {
  const [albumId, setAlbum] = useState(initialAlbum ?? "");
  const cursor = useCursor();
  const albums = useQuery({
    queryKey: ["drive-destination-albums", eventId, cursor.after],
    placeholderData: keepPreviousData,
    queryFn: () =>
      catalog(
        `events/${eventId}/albums?scope=managed&limit=25${cursor.query}`,
        pageSchema(albumSchema),
      ),
  });
  const requestedAlbum = useQuery({
    queryKey: ["drive-destination-album", eventId, albumId],
    queryFn: () =>
      catalog(
        `events/${eventId}/albums?scope=managed&album_id=${albumId}`,
        pageSchema(albumSchema),
      ),
    enabled: Boolean(albumId),
  });

  if (albums.isPending) return <LoadingState>Memuat album…</LoadingState>;
  if (albums.isError)
    return (
      <DataProblem error={albums.error} retry={() => void albums.refetch()} />
    );
  const choices = albums.data.items;
  const selected =
    choices.find(({ id }) => id === albumId) ??
    requestedAlbum.data?.items.find(({ id }) => id === albumId);
  const unavailable =
    albumId &&
    (requestedAlbum.isError || (requestedAlbum.isSuccess && !selected));
  return (
    <div className="space-y-4">
      <div className="max-w-xl">
        <Field label="Album tujuan">
          <select
            className={fieldClass}
            value={albumId}
            onChange={(e) => setAlbum(e.target.value)}
          >
            <option value="">Pilih album</option>
            {albumId && !choices.some(({ id }) => id === albumId) && (
              <option value={albumId}>
                {selected?.title ??
                  (unavailable ? "Album tidak tersedia" : "Memeriksa album…")}
              </option>
            )}
            {choices.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {!choices.length && !cursor.after && (
        <p className="text-sm text-support">Acara ini belum memiliki album.</p>
      )}
      <PageControls
        cursor={cursor}
        next={albums.data.next}
        disabled={albums.isFetching}
      />
      {unavailable && (
        <p role="alert" className="text-sm">
          Album tujuan tidak tersedia untuk acara ini. Pilih album yang
          tersedia.
        </p>
      )}
      {selected && !unavailable && (
        <>
          <Link
            href={`/admin/events/${eventId}#album-${selected.id}`}
            className={textLink}
          >
            Kembali ke album tujuan
          </Link>
          <DriveAlbum key={selected.id} albumId={selected.id} />
        </>
      )}
    </div>
  );
}
