"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/button";
import { LoadingState } from "@/components/feedback";
import { PhotoAlbum } from "@/features/photos/photo-album";
import { albumSchema, catalog, pageSchema, writeCatalog } from "./catalog-http";
import {
  CatalogForm,
  ConfirmCatalogAction,
  DataProblem,
  Field,
  PageControls,
  fieldClass,
  useCursor,
} from "./catalog-controls";

export function AlbumDirectory({
  eventId,
  admin,
}: {
  eventId: string;
  admin: boolean;
}) {
  const cursor = useCursor();
  const base = `events/${eventId}/albums`;
  const path = `${base}?scope=${admin ? "managed" : "participant"}${cursor.query}`;
  const albums = useQuery({
    queryKey: ["catalog", path],
    queryFn: () => catalog(path, pageSchema(albumSchema)),
  });

  return (
    <section
      id="album"
      aria-labelledby="album-title"
      className="workspace-section space-y-4 border-t border-border py-5"
      tabIndex={-1}
    >
      <header
        className={
          admin
            ? "flex flex-wrap items-center justify-between gap-2"
            : undefined
        }
      >
        <h2
          id="album-title"
          className={
            admin
              ? "font-display text-2xl tracking-tight"
              : "text-xl font-extrabold"
          }
        >
          Album
        </h2>
        {admin && (
          <Button variant="secondary" asChild>
            <a href="#tambah-album">Ke formulir tambah album</a>
          </Button>
        )}
      </header>
      {albums.isPending &&
        (admin ? (
          <LoadingState>Memuat album…</LoadingState>
        ) : (
          <p role="status">Memuat album…</p>
        ))}
      {albums.isError && (
        <DataProblem error={albums.error} retry={() => void albums.refetch()} />
      )}
      {albums.data && (
        <>
          {albums.data.items.length === 0 ? (
            <p className="text-support">Belum ada album di halaman ini.</p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {albums.data.items.map((album) => (
                <li
                  key={album.id}
                  id={`album-${album.id}`}
                  tabIndex={admin ? -1 : undefined}
                  className={
                    admin
                      ? "workspace-section space-y-3 py-4"
                      : "space-y-2 py-3"
                  }
                >
                  <h3 className="font-bold [overflow-wrap:anywhere]">
                    {album.title}
                  </h3>
                  <PhotoAlbum albumId={album.id} admin={admin} />
                  {admin && (
                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                      <details className="min-w-0 max-w-full">
                        <summary className="flex min-h-11 cursor-pointer items-center font-bold underline">
                          Edit album
                        </summary>
                        <CatalogForm
                          submit="Simpan album"
                          success="Album diperbarui."
                          run={(values) =>
                            writeCatalog(
                              `albums/${album.id}`,
                              albumSchema,
                              "PATCH",
                              {
                                title: String(values.get("title") ?? "").trim(),
                              },
                            )
                          }
                        >
                          <Field label="Judul album baru">
                            <input
                              className={fieldClass}
                              name="title"
                              required
                              maxLength={160}
                              defaultValue={album.title}
                            />
                          </Field>
                        </CatalogForm>
                      </details>
                      <ConfirmCatalogAction
                        label="Hapus album"
                        title="Hapus album?"
                        submit="Hapus album ini"
                        success="Album dihapus."
                        description={`Hapus album ${album.title} dari acara ini?`}
                        run={() =>
                          writeCatalog(
                            `albums/${album.id}`,
                            z.undefined(),
                            "DELETE",
                          )
                        }
                        focusAfter="album"
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <PageControls cursor={cursor} next={albums.data.next} />
        </>
      )}
      {admin && (
        <div
          id="tambah-album"
          tabIndex={-1}
          className="workspace-section max-w-lg space-y-3 border-t border-border bg-paper p-4"
        >
          <h3 className="font-extrabold">Buat album baru</h3>
          <CatalogForm
            submit="Tambah album"
            success="Album ditambahkan."
            run={(values) =>
              writeCatalog(base, albumSchema, "POST", {
                title: String(values.get("title") ?? "").trim(),
              })
            }
          >
            <Field label="Judul album">
              <input
                className={fieldClass}
                name="title"
                required
                maxLength={160}
              />
            </Field>
          </CatalogForm>
        </div>
      )}
    </section>
  );
}
