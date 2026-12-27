"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { catalog, eventSchema, pageSchema, writeCatalog } from "./catalog-http";
import {
  CatalogForm,
  DataProblem,
  Field,
  PageControls,
  fieldClass,
  textLink,
  useCursor,
} from "./catalog-controls";
import { EventFields, eventFields, eventLabels } from "./event-fields";

type Organization = { id: string; name: string };

export function EventDirectory({
  organizations,
}: {
  organizations?: Organization[];
}) {
  const router = useRouter();
  const cursor = useCursor();
  const admin = organizations !== undefined;
  const base = admin ? "/admin/events" : "/client/events";
  const path = `events?scope=${admin ? "managed" : "participant"}${cursor.query}`;
  const events = useQuery({
    queryKey: ["catalog", path],
    queryFn: () => catalog(path, pageSchema(eventSchema)),
  });

  return (
    <div
      className={
        admin
          ? "grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.55fr)]"
          : "space-y-5"
      }
    >
      <section aria-labelledby="event-list-title" className="min-w-0 space-y-3">
        <h2 id="event-list-title" className="text-lg font-extrabold">
          {admin ? "Acara organisasi" : "Acara yang dapat Anda akses"}
        </h2>
        {events.isPending && <p role="status">Memuat acara…</p>}
        {events.isError && (
          <DataProblem
            error={events.error}
            retry={() => void events.refetch()}
          />
        )}
        {events.data && (
          <>
            {events.data.items.length === 0 ? (
              <p className="border-y border-border py-4 text-support">
                {cursor.after
                  ? "Tidak ada acara di halaman ini."
                  : admin
                    ? "Belum ada acara. Buat draf acara untuk memulai."
                    : "Belum ada akses ke acara. Buka tautan undangan dari penyelenggara."}
              </p>
            ) : (
              <ul className="divide-y divide-border border-y border-border">
                {events.data.items.map((event) => (
                  <li key={event.id} className="py-3">
                    <Link
                      href={`${base}/${event.id}`}
                      className={`${textLink} flex w-full justify-between [overflow-wrap:anywhere]`}
                    >
                      {event.title}{" "}
                      <ArrowUpRight
                        size={17}
                        className="shrink-0"
                        aria-hidden
                      />
                    </Link>
                    {admin && (
                      <p className="text-sm text-support">
                        {eventLabels[event.status]} ·{" "}
                        {organizations.find(({ id }) => id === event.org_id)
                          ?.name ?? "Organisasi"}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <PageControls cursor={cursor} next={events.data.next} />
          </>
        )}
      </section>
      {admin && (
        <section
          aria-labelledby="new-event-title"
          className="min-w-0 space-y-3 border-t border-border bg-paper p-4 sm:p-5 lg:border-t-0 lg:border-l"
        >
          <h2 id="new-event-title" className="text-lg font-extrabold">
            Buat acara
          </h2>
          <CatalogForm
            submit="Buat draf acara"
            success="Draf acara dibuat."
            run={(values) =>
              writeCatalog("events", eventSchema, "POST", {
                ...eventFields(values),
                org_id: values.get("org_id"),
              })
            }
            onSuccess={(event) => router.push(`/admin/events/${event.id}`)}
          >
            <Field label="Organisasi">
              <select
                name="org_id"
                className={fieldClass}
                required
                defaultValue={
                  organizations.length === 1 ? organizations[0].id : ""
                }
              >
                <option value="" disabled>
                  Pilih organisasi
                </option>
                {organizations.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            <EventFields />
          </CatalogForm>
        </section>
      )}
    </div>
  );
}
