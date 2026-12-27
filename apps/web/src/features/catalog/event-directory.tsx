"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/button";
import { LoadingState } from "@/components/feedback";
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
import { EventFields, eventFields } from "./event-fields";
import { EventStatus, eventLabels } from "./event-status";

type Organization = { id: string; name: string };

export function EventDirectory({
  organizations,
}: {
  organizations?: Organization[];
}) {
  const router = useRouter();
  const cursor = useCursor();
  const admin = organizations !== undefined;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const base = admin ? "/admin/events" : "/client/events";
  const path = `events?scope=${admin ? "managed" : "participant"}${cursor.query}`;
  const events = useQuery({
    queryKey: ["catalog", path],
    queryFn: () => catalog(path, pageSchema(eventSchema)),
  });
  const visible =
    events.data?.items.filter(
      (event) =>
        !admin ||
        ((!status || event.status === status) &&
          event.title
            .toLocaleLowerCase("id-ID")
            .includes(search.trim().toLocaleLowerCase("id-ID"))),
    ) ?? [];

  return (
    <div
      className={
        admin
          ? "grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,0.65fr)]"
          : "space-y-5"
      }
    >
      <section aria-labelledby="event-list-title" className="min-w-0 space-y-3">
        <h2 id="event-list-title" className="text-lg font-extrabold">
          {admin ? "Acara organisasi" : "Acara yang dapat Anda akses"}
        </h2>
        {admin && (
          <Button asChild variant="secondary">
            <a href="#buat-acara">Ke formulir buat acara</a>
          </Button>
        )}
        {admin && Boolean(events.data?.items.length) && (
          <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,0.5fr)]">
            <Field label="Cari judul di halaman ini">
              <input
                type="search"
                className={fieldClass}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </Field>
            <Field label="Filter status di halaman ini">
              <select
                className={fieldClass}
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">Semua status</option>
                {Object.entries(eventLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}
        {events.isPending &&
          (admin ? (
            <LoadingState>Memuat acara…</LoadingState>
          ) : (
            <p role="status">Memuat acara…</p>
          ))}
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
            ) : visible.length === 0 ? (
              <p
                role="status"
                className="border-y border-border py-4 text-support"
              >
                Tidak ada acara yang cocok di halaman ini.
              </p>
            ) : (
              <ul className="divide-y divide-border border-y border-border">
                {visible.map((event) => (
                  <li
                    key={event.id}
                    className={
                      admin
                        ? "grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                        : "py-3"
                    }
                  >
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
                      <div className="space-y-1 text-sm text-support">
                        <EventStatus status={event.status} />
                        <p>
                          {organizations.find(({ id }) => id === event.org_id)
                            ?.name ?? "Organisasi"}
                        </p>
                      </div>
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
          id="buat-acara"
          tabIndex={-1}
          aria-labelledby="new-event-title"
          className="workspace-section min-w-0 space-y-3 border border-border bg-paper p-4 sm:p-5"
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
