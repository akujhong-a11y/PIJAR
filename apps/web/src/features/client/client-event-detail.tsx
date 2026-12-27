"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LoadingState } from "@/components/feedback";
import {
  DataProblem,
  PageControls,
  useCursor,
} from "@/features/catalog/catalog-controls";
import {
  albumSchema,
  catalog,
  eventSchema,
  pageSchema,
} from "@/features/catalog/catalog-http";
import { ClientGallery } from "./client-gallery";

export function ClientEventDetail({
  eventId,
  participantId,
  hasDirectory,
}: {
  eventId: string;
  participantId: string;
  hasDirectory: boolean;
}) {
  const albumsCursor = useCursor();
  const [preferredAlbum, setPreferredAlbum] = useState<string>();
  const eventPath = `events/${eventId}?scope=participant`;
  const albumsPath = `events/${eventId}/albums?scope=participant&limit=12${albumsCursor.query}`;
  const event = useQuery({
    queryKey: ["catalog", eventPath],
    queryFn: () => catalog(eventPath, eventSchema),
    refetchOnWindowFocus: true,
  });
  const albums = useQuery({
    queryKey: ["catalog", albumsPath],
    queryFn: () => catalog(albumsPath, pageSchema(albumSchema)),
    enabled: event.isSuccess,
    refetchOnWindowFocus: true,
  });
  const active =
    albums.data?.items.find((item) => item.id === preferredAlbum) ??
    albums.data?.items[0];

  return (
    <div className="min-w-0 space-y-6 pt-5 sm:pt-7">
      {hasDirectory && (
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold underline underline-offset-4"
          href="/client/events"
        >
          <ChevronLeft size={18} aria-hidden /> Semua acara
        </Link>
      )}
      {event.isPending ? (
        <LoadingState>Memuat acara…</LoadingState>
      ) : event.isError ? (
        <div className="space-y-3">
          <h1 className="font-display text-page tracking-tight">
            Acara tidak dapat dibuka
          </h1>
          <DataProblem error={event.error} retry={() => void event.refetch()} />
        </div>
      ) : (
        <>
          <header className="space-y-2 border-b border-border pb-5">
            <h1 className="font-display text-page tracking-tight [overflow-wrap:anywhere]">
              {event.data.title}
            </h1>
            {event.data.description && (
              <p className="max-w-prose whitespace-pre-wrap text-support [overflow-wrap:anywhere]">
                {event.data.description}
              </p>
            )}
          </header>
          <section aria-labelledby="client-albums-title" className="space-y-3">
            <h2 id="client-albums-title" className="text-lg font-extrabold">
              Album
            </h2>
            {albums.isPending ? (
              <LoadingState>Memuat album…</LoadingState>
            ) : albums.isError ? (
              <DataProblem
                error={albums.error}
                retry={() => void albums.refetch()}
              />
            ) : (
              <>
                {active ? (
                  <ul className="flex flex-wrap gap-2" aria-label="Pilih album">
                    {albums.data.items.map((album) => (
                      <li key={album.id} className="min-w-0 max-w-full">
                        <button
                          type="button"
                          aria-pressed={album.id === active.id}
                          onClick={() => setPreferredAlbum(album.id)}
                          className="min-h-11 max-w-full border border-control px-3 py-2 text-left text-sm font-bold [overflow-wrap:anywhere] aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white"
                        >
                          {album.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p
                    role="status"
                    className="border-l-2 border-accent bg-paper p-4 text-support"
                  >
                    Belum ada album yang dapat dilihat.
                  </p>
                )}
                <PageControls
                  cursor={albumsCursor}
                  next={albums.data.next}
                  label="Halaman album"
                />
                {active && (
                  <ClientGallery
                    key={active.id}
                    album={active}
                    participantId={participantId}
                  />
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
