"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";
import { PageControls, useCursor } from "@/features/catalog/catalog-controls";
import { pageSchema } from "@/features/catalog/catalog-http";
import { IndexingStatus } from "@/features/indexing/indexing-status";
import {
  batchPending,
  batchSchema,
  photoMessage,
  photoRequest,
  photoSchema,
  type Batch,
  type Photo,
} from "./photo-http";
import { PhotoUpload } from "./photo-upload";

const states: Record<Batch["status"], string> = {
  receiving: "Menerima file",
  queued: "Menunggu giliran",
  running: "Memproses",
  succeeded: "Selesai",
  partial: "Selesai sebagian",
  failed: "Gagal",
};
const retryMessages: Record<string, string> = {
  invalid_image:
    "Gambar rusak, tidak sesuai format, atau melebihi batas dimensi.",
  unsafe_archive: "Arsip ZIP ditolak oleh pemeriksaan keamanan.",
  staging_failed: "File tidak tersimpan lengkap. Unggah kembali file.",
  processing_unavailable: "Pemrosesan terhenti sementara.",
  processing_failed: "Pemrosesan gagal setelah batas percobaan tercapai.",
  retry_expired: "Masa percobaan ulang telah habis.",
};

function UploadStatus({
  batch,
  refresh,
}: {
  batch: Batch;
  refresh: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const processed = batch.ready + batch.duplicates + batch.rejected;
  async function retry() {
    setPending(true);
    setMessage("");
    try {
      await photoRequest("uploads/" + batch.id + "/retry", batchSchema, {
        method: "POST",
      });
      refresh();
    } catch (error) {
      setMessage(photoMessage(error));
    } finally {
      setPending(false);
    }
  }
  return (
    <li className="space-y-1 py-2">
      <p className="text-sm font-bold" role="status">
        {batch.source === "zip" ? "ZIP" : "Foto"} · {states[batch.status]}
      </p>
      <time className="text-xs text-support" dateTime={batch.created_at}>
        {new Date(batch.created_at).toLocaleString("id-ID")}
      </time>
      {batch.total > 0 && (
        <p className="text-sm text-support">
          {processed}/{batch.total} diperiksa · {batch.ready} siap ·{" "}
          {batch.duplicates} duplikat · {batch.rejected} ditolak
        </p>
      )}
      {batch.error_code && (
        <p className="text-sm text-support">
          {retryMessages[batch.error_code] ?? "Pemrosesan belum selesai."}
        </p>
      )}
      {batch.can_retry && (
        <Button type="button" disabled={pending} onClick={() => void retry()}>
          {pending ? "Mengantrekan…" : "Coba proses lagi"}
        </Button>
      )}
      {message && (
        <p role="alert" className="text-sm">
          {message}
        </p>
      )}
    </li>
  );
}

function Thumbnail({
  item,
  admin,
  change,
}: {
  item: Photo;
  admin: boolean;
  change: (photo: Photo) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const updated = await photoRequest("photos/" + item.id, photoSchema, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participant_visible: !item.participant_visible,
        }),
      });
      change(updated);
    } catch (failure) {
      setError(photoMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="min-w-0 space-y-2">
      {unavailable ? (
        <p className="grid aspect-4/3 place-items-center border border-border p-2 text-center text-sm">
          Pratinjau tidak tersedia.
        </p>
      ) : (
        // The authenticated proxy streams a pre-sized private thumbnail.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={
            "/api/photos/photos/" +
            item.id +
            "/thumbnail?scope=" +
            (admin ? "managed" : "participant")
          }
          alt="Foto acara"
          loading="lazy"
          width={item.width}
          height={item.height}
          onError={() => setUnavailable(true)}
          className="aspect-4/3 w-full border border-border bg-canvas object-contain"
        />
      )}
      {admin && (
        <>
          <p className="text-xs text-support">
            {item.participant_visible
              ? "Dibagikan ke peserta"
              : "Khusus pengelola"}
          </p>
          <Button type="button" disabled={busy} onClick={() => void toggle()}>
            {item.participant_visible ? "Sembunyikan" : "Bagikan ke peserta"}
          </Button>
          <IndexingStatus photoId={item.id} />
        </>
      )}
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
    </li>
  );
}

function AlbumContent({ albumId, admin }: { albumId: string; admin: boolean }) {
  const client = useQueryClient();
  const cursor = useCursor();
  const uploadCursor = useCursor();
  const [last, setLast] = useState<Batch | null>(null);
  const path = "albums/" + albumId;
  const scope = admin ? "managed" : "participant";
  const photoList = ["photo-list", albumId, scope, cursor.query];
  const query = useQuery({
    queryKey: photoList,
    queryFn: () =>
      photoRequest(
        path + "/photos?scope=" + scope + cursor.query,
        pageSchema(photoSchema),
      ),
  });
  const uploads = useQuery({
    queryKey: ["photo-uploads", albumId, uploadCursor.query],
    queryFn: () =>
      photoRequest(
        path + "/uploads?limit=10" + uploadCursor.query,
        pageSchema(batchSchema),
      ),
    enabled: admin,
    refetchInterval: ({ state }) =>
      state.data?.items.some(batchPending) ? 2000 : false,
  });
  const latest = useQuery({
    queryKey: ["photo-upload", last?.id],
    queryFn: () => photoRequest("uploads/" + last?.id, batchSchema),
    initialData: last ?? undefined,
    enabled: last !== null,
    refetchInterval: ({ state }) =>
      state.data && batchPending(state.data) ? 2000 : false,
  });
  const uploadSnapshot = [
    ...(uploads.data?.items ?? []),
    ...(latest.data ? [latest.data] : []),
  ]
    .map((item) => [item.id, item.status, item.ready].join(":"))
    .join(",");
  useEffect(() => {
    if (admin)
      void client.invalidateQueries({ queryKey: ["photo-list", albumId] });
  }, [admin, albumId, client, uploadSnapshot]);

  const refresh = () => {
    void uploads.refetch();
    if (last) void latest.refetch();
  };
  const shownUploads =
    uploads.data?.items.filter((item) => item.id !== latest.data?.id) ?? [];

  return (
    <div className="space-y-4">
      {admin && (
        <>
          <PhotoUpload
            albumId={albumId}
            onSuccess={(batch) => {
              setLast(batch);
              void uploads.refetch();
            }}
          />
          {uploads.isPending && (
            <p role="status" className="text-sm">
              Memuat status unggahan…
            </p>
          )}
          {uploads.isError && (
            <p role="alert" className="text-sm">
              {photoMessage(uploads.error)}
            </p>
          )}
          {(shownUploads.length > 0 || latest.data) && (
            <ul
              aria-label="Status unggahan foto"
              className="divide-y divide-border"
            >
              {latest.data && (
                <UploadStatus
                  key={latest.data.id}
                  batch={latest.data}
                  refresh={refresh}
                />
              )}
              {shownUploads.map((item) => (
                <UploadStatus key={item.id} batch={item} refresh={refresh} />
              ))}
            </ul>
          )}
          {uploads.data && (
            <PageControls cursor={uploadCursor} next={uploads.data.next} />
          )}
        </>
      )}
      {query.isPending && <p role="status">Memuat foto…</p>}
      {query.isError && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          {photoMessage(query.error)}
          <Button type="button" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        </p>
      )}
      {query.data && (
        <>
          {query.data.items.length === 0 && (
            <p className="text-sm text-support">
              Belum ada foto yang dapat dilihat.
            </p>
          )}
          <ul
            aria-label="Pratinjau foto"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            {query.data.items.map((item) => (
              <Thumbnail
                key={item.id}
                item={item}
                admin={admin}
                change={(updated) => {
                  client.setQueryData<typeof query.data>(
                    photoList,
                    (current) =>
                      current && {
                        ...current,
                        items: current.items.map((photo) =>
                          photo.id === updated.id ? updated : photo,
                        ),
                      },
                  );
                  void query.refetch();
                }}
              />
            ))}
          </ul>
          <PageControls cursor={cursor} next={query.data.next} />
        </>
      )}
    </div>
  );
}

export function PhotoAlbum({
  albumId,
  admin,
}: {
  albumId: string;
  admin: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="space-y-3"
    >
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold underline">
        {admin ? "Unggah dan kelola foto" : "Lihat foto album"}
      </summary>
      {open && <AlbumContent albumId={albumId} admin={admin} />}
    </details>
  );
}
