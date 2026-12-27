"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { LoadingState } from "@/components/feedback";
import {
  DataProblem,
  PageControls,
  useCursor,
} from "@/features/catalog/catalog-controls";
import {
  catalog,
  eventSchema,
  pageSchema,
} from "@/features/catalog/catalog-http";

export function ClientEventList() {
  const cursor = useCursor();
  const path = `events?scope=participant&limit=12${cursor.query}`;
  const events = useQuery({
    queryKey: ["catalog", path],
    queryFn: () => catalog(path, pageSchema(eventSchema)),
  });

  if (events.isPending)
    return <LoadingState>Memuat acara yang tersedia…</LoadingState>;
  if (events.isError)
    return (
      <DataProblem error={events.error} retry={() => void events.refetch()} />
    );

  return (
    <section aria-label="Daftar acara saya" className="space-y-3">
      {events.data.items.length === 0 ? (
        <div
          className="max-w-xl border-s-2 border-accent bg-paper p-4 sm:p-6"
          role="status"
        >
          <h2 className="font-display text-2xl tracking-tight">
            {cursor.after
              ? "Tidak ada acara di halaman ini"
              : "Belum ada acara yang dapat dibuka"}
          </h2>
          <p className="mt-2 text-support">
            {cursor.after
              ? "Kembali ke halaman sebelumnya untuk melihat acara yang masih tersedia."
              : "Buka tautan atau pindai QR undangan dari penyelenggara. Setelah diterima, acara akan muncul di sini."}
          </p>
        </div>
      ) : (
        <ul className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
          {events.data.items.map((event) => (
            <li
              key={event.id}
              className="min-w-0 border-t border-control py-4 sm:py-5"
            >
              <h2 className="text-xl font-extrabold tracking-tight [overflow-wrap:anywhere]">
                <Link
                  href={`/client/events/${event.id}`}
                  prefetch={false}
                  className="flex min-h-11 items-start justify-between gap-3 py-1.5 hover:underline underline-offset-4"
                >
                  <span>{event.title}</span>
                  <ArrowUpRight
                    size={18}
                    className="mt-1 shrink-0 text-accent-ink"
                    aria-hidden
                  />
                </Link>
              </h2>
              {event.description && (
                <p className="mt-1 line-clamp-3 text-sm text-support [overflow-wrap:anywhere]">
                  {event.description}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <PageControls
        cursor={cursor}
        next={events.data.next}
        label="Halaman acara"
      />
    </section>
  );
}
