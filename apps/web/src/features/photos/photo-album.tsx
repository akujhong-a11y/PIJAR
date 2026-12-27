"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/button";
import { Dialog } from "@/components/dialog";
import { Alert, Badge, LoadingState, ProgressBar } from "@/components/feedback";
import { ScopedPhotoPreview } from "@/components/scoped-photo-preview";
import { PageControls, useCursor } from "@/features/catalog/catalog-controls";
import { pageSchema } from "@/features/catalog/catalog-http";
import { IndexingStatus } from "@/features/indexing/indexing-status";
import {
  batchPending,
  batchSchema,
  photoMessage,
  photoRequest,
  photoSchema,
  setPhotoDownloadPermission,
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
        <>
          <p className="text-sm text-support">
            {processed}/{batch.total} diperiksa · {batch.ready} siap ·{" "}
            {batch.duplicates} duplikat · {batch.rejected} ditolak
          </p>
          <ProgressBar
            aria-label="Kemajuan pemrosesan unggahan"
            max={batch.total}
            value={processed}
          />
        </>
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
  position,
  change,
  selected,
  onSelect,
  onPermission,
}: {
  item: Photo;
  admin: boolean;
  position: number;
  change: (photo: Photo) => void;
  selected: boolean;
  onSelect: () => void;
  onPermission: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const source = `/api/photos/photos/${item.id}/thumbnail?scope=${admin ? "managed" : "participant"}`;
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
    <li
      className={
        admin
          ? "min-w-0 space-y-2 border border-border bg-surface p-2"
          : "min-w-0 space-y-2"
      }
    >
      {admin ? (
        <ScopedPhotoPreview src={source} name={`Foto album ${position}`} />
      ) : unavailable ? (
        <p className="grid aspect-4/3 place-items-center border border-border p-2 text-center text-sm">
          Pratinjau tidak tersedia.
        </p>
      ) : (
        // The authenticated proxy streams a pre-sized private thumbnail.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={source}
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
          <Badge tone={item.participant_visible ? "success" : "neutral"}>
            {item.participant_visible
              ? "Dibagikan ke peserta"
              : "Khusus pengelola"}
          </Badge>
          <p className="text-sm text-support">
            {item.width} × {item.height} px ·{" "}
            {item.mime === "image/png" ? "PNG" : "JPEG"}
          </p>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            aria-busy={busy}
            onClick={() => void toggle()}
          >
            {item.participant_visible ? "Sembunyikan" : "Bagikan ke peserta"}
          </Button>
          {item.participant_visible && (
            <div className="space-y-1 border-t border-border pt-2">
              <p className="text-sm text-support">
                {item.can_download
                  ? "Unduhan asli diizinkan"
                  : "Unduhan asli nonaktif"}
              </p>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={onSelect}
                  aria-label={`Pilih foto album ${position} untuk izin unduh`}
                />
                Pilih untuk izin unduh
              </label>
              <Button variant="secondary" onClick={onPermission}>
                {item.can_download
                  ? "Cabut izin unduh"
                  : "Izinkan unduh foto asli"}
              </Button>
            </div>
          )}
          <IndexingStatus photoId={item.id} />
        </>
      )}
      {error && (
        <Alert role="alert" tone="danger">
          {error}
        </Alert>
      )}
    </li>
  );
}

function AlbumContent({ albumId, admin }: { albumId: string; admin: boolean }) {
  const client = useQueryClient();
  const cursor = useCursor();
  const uploadCursor = useCursor();
  const [last, setLast] = useState<Batch | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [permission, setPermission] = useState<{
    ids: string[];
    enabled: boolean;
  } | null>(null);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [permissionError, setPermissionError] = useState("");
  const [permissionNotice, setPermissionNotice] = useState("");
  const permissionDialog = useRef<HTMLDialogElement>(null);
  const permissionTitle = useId();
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
  const eligible =
    query.data?.items
      .filter((item) => item.participant_visible)
      .map((item) => item.id) ?? [];
  const selectedOnPage = selected.filter((id) => eligible.includes(id));

  function confirmPermission(ids: string[], enabled: boolean) {
    setPermission({ ids, enabled });
    setPermissionError("");
    setPermissionNotice("");
    permissionDialog.current?.showModal();
  }

  async function savePermission() {
    if (!permission || permissionBusy) return;
    setPermissionBusy(true);
    setPermissionError("");
    try {
      const result = await setPhotoDownloadPermission(
        albumId,
        permission.ids,
        permission.enabled,
      );
      await query.refetch();
      setSelected([]);
      setPermissionNotice(
        `Izin unduh diperbarui untuk ${result.updated} foto.`,
      );
      permissionDialog.current?.close();
    } catch (error) {
      setPermissionError(photoMessage(error));
    } finally {
      setPermissionBusy(false);
    }
  }

  const uploadTools = admin ? (
    <section className="space-y-4 border-t border-border py-4">
      <h4 className="font-extrabold">Tambah foto</h4>
      <PhotoUpload
        albumId={albumId}
        onSuccess={(batch) => {
          setLast(batch);
          void uploads.refetch();
        }}
      />
      <h4 className="border-t border-border pt-4 font-extrabold">
        Riwayat unggah langsung
      </h4>
      {uploads.isPending && (
        <LoadingState>Memuat status unggahan…</LoadingState>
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
      {uploads.data && !shownUploads.length && !latest.data && (
        <p className="text-sm text-support">
          Belum ada unggahan langsung pada halaman ini.
        </p>
      )}
    </section>
  ) : null;

  return (
    <div className="space-y-4">
      {admin && (
        <h4 className="font-extrabold">
          Foto siap
          {query.data ? ` · ${query.data.items.length} di halaman ini` : ""}
        </h4>
      )}
      {query.isPending &&
        (admin ? (
          <LoadingState>Memuat foto…</LoadingState>
        ) : (
          <p role="status">Memuat foto…</p>
        ))}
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
          {admin && eligible.length > 0 && (
            <section
              className="space-y-2 border-y border-border py-3"
              aria-label="Izin unduh foto"
            >
              <h5 className="text-sm font-extrabold">Izin unduh foto asli</h5>
              <p className="text-sm text-support">
                Izin unduh diatur terpisah dari izin melihat foto.{" "}
                {selectedOnPage.length} dipilih di halaman ini.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setSelected(eligible)}
                >
                  Pilih foto dibagikan di halaman ini
                </Button>
                <Button
                  variant="quiet"
                  disabled={!selectedOnPage.length}
                  onClick={() => setSelected([])}
                >
                  Batalkan pilihan
                </Button>
                <Button
                  disabled={!selectedOnPage.length}
                  onClick={() => confirmPermission(selectedOnPage, true)}
                >
                  Izinkan unduhan pilihan
                </Button>
                <Button
                  variant="secondary"
                  disabled={!selectedOnPage.length}
                  onClick={() => confirmPermission(selectedOnPage, false)}
                >
                  Cabut izin pilihan
                </Button>
              </div>
              {permissionNotice && (
                <p className="text-sm" role="status">
                  {permissionNotice}
                </p>
              )}
            </section>
          )}
          {admin && (
            <Dialog
              ref={permissionDialog}
              aria-labelledby={permissionTitle}
              className="space-y-3 p-4 sm:p-6"
              onCancel={(event) => {
                if (permissionBusy) event.preventDefault();
              }}
            >
              <h5
                id={permissionTitle}
                className="font-display text-2xl tracking-tight"
              >
                {permission?.enabled
                  ? "Izinkan unduh foto asli?"
                  : "Cabut izin unduh?"}
              </h5>
              <p className="text-support">
                {permission?.enabled
                  ? "Foto asli mempertahankan kualitas dan metadata EXIF, termasuk kemungkinan informasi lokasi GPS. Aktifkan hanya jika Anda berwenang membagikan foto asli beserta metadata yang tertanam."
                  : "Peserta tidak dapat mengunduh foto pilihan atau arsip PIJAR yang berisi foto tersebut. Salinan yang sudah disimpan peserta tetap berada di perangkat mereka."}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  disabled={permissionBusy}
                  onClick={() => permissionDialog.current?.close()}
                >
                  Batal
                </Button>
                <Button
                  disabled={permissionBusy}
                  aria-busy={permissionBusy}
                  onClick={() => void savePermission()}
                >
                  {permissionBusy
                    ? "Menyimpan…"
                    : permission?.enabled
                      ? "Konfirmasi izin unduh"
                      : "Konfirmasi cabut izin"}
                </Button>
              </div>
              {permissionError && (
                <Alert role="alert" tone="danger">
                  {permissionError}
                </Alert>
              )}
            </Dialog>
          )}
          {query.data.items.length === 0 && (
            <p className="text-sm text-support">
              Belum ada foto yang dapat dilihat.
            </p>
          )}
          <ul
            aria-label="Pratinjau foto"
            className={
              admin
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
                : "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            }
          >
            {query.data.items.map((item, index) => (
              <Thumbnail
                key={item.id}
                item={item}
                admin={admin}
                position={index + 1}
                selected={selectedOnPage.includes(item.id)}
                onSelect={() =>
                  setSelected((current) =>
                    current.includes(item.id)
                      ? current.filter((id) => id !== item.id)
                      : [...current, item.id],
                  )
                }
                onPermission={() =>
                  confirmPermission([item.id], !item.can_download)
                }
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
      {uploadTools}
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
