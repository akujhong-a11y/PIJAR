"use client";

import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/button";
import { Dialog } from "@/components/dialog";
import { Alert, LoadingState } from "@/components/feedback";
import { PageControls, useCursor } from "@/features/catalog/catalog-controls";
import {
  CatalogError,
  pageSchema,
  type AlbumInfo,
} from "@/features/catalog/catalog-http";
import {
  cancelAlbumDownloads,
  cancelPhotoDownload,
  createPhotoDownload,
  listAlbumDownloads,
  photoMessage,
  photoRequest,
  photoSchema,
  type Photo,
  type PhotoDownload,
} from "@/features/photos/photo-http";
import { ClientDownloads } from "./client-downloads";
import { ClientPhotoViewer, participantThumbnail } from "./client-photo-viewer";

function GalleryThumbnail({ photo }: { photo: Photo }) {
  const [missing, setMissing] = useState(false);
  return missing ? (
    <span className="grid size-full place-content-center gap-1 p-1 text-center text-xs text-support">
      <ImageOff size={18} className="mx-auto" aria-hidden />
      Foto tidak tersedia
    </span>
  ) : (
    // The browser requests only a private, pre-sized thumbnail from PIJAR.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={participantThumbnail(photo.id)}
      alt=""
      width={photo.width}
      height={photo.height}
      loading="lazy"
      decoding="async"
      className="size-full object-cover"
      onError={() => setMissing(true)}
    />
  );
}

export function ClientGallery({
  album,
  participantId,
}: {
  album: AlbumInfo;
  participantId: string;
}) {
  const cursor = useCursor();
  const cache = useQueryClient();
  const archiveKey = ["album-zip-downloads", participantId, album.id];
  const downloadSection = `unduhan-${album.id}`;
  const confirmTitle = useId();
  const [index, setIndex] = useState<number | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [albumSelection, setAlbumSelection] = useState<{
    count: number;
    more: boolean;
  } | null>(null);
  const [counting, setCounting] = useState(false);
  const [requests, setRequests] = useState<PhotoDownload[][]>([]);
  const [zipPending, setZipPending] = useState(false);
  const [originalPending, setOriginalPending] = useState(false);
  const [failure, setFailure] = useState("");
  const [zipMessage, setZipMessage] = useState("");
  const [cancelPending, setCancelPending] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState<{
    error: boolean;
    text: string;
  }>();
  const cancelling = useRef(false);
  const zipPreparing = useRef<Promise<PhotoDownload[]> | null>(null);
  const submitKey = useRef<{ selection: string; key: string } | null>(null);
  const originalPreparing = useRef(false);
  const countRequest = useRef<AbortController | null>(null);
  const confirmation = useRef<HTMLDialogElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  const photos = useQuery({
    queryKey: ["client-photos", album.id, cursor.query],
    queryFn: () =>
      photoRequest(
        `albums/${album.id}/photos?scope=participant${cursor.query}`,
        pageSchema(photoSchema),
      ),
    refetchOnWindowFocus: true,
  });
  const archives = useInfiniteQuery({
    queryKey: archiveKey,
    queryFn: ({ pageParam, signal }) =>
      listAlbumDownloads(album.id, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    refetchOnWindowFocus: true,
  });
  const permission =
    photos.data?.items.filter((item) => item.can_download) ?? [];
  const items = photos.isSuccess ? photos.data.items : [];
  const localIds = new Set(
    requests.flatMap((parts) => parts.map(({ id }) => id)),
  );
  const restored =
    archives.data?.pages.flatMap((page) =>
      page.items.filter(({ id }) => !localIds.has(id)).map((job) => [job]),
    ) ?? [];
  const visibleRequests = [...requests, ...restored];
  const hasZip = visibleRequests.some(([job]) => job.mode === "zip");
  const canSelect =
    permission.length > 0 || Boolean(photos.data?.next || cursor.after);
  const selectAlbum = albumSelection !== null;
  const selectedCount = albumSelection?.count ?? selected.length;

  useEffect(() => () => countRequest.current?.abort(), []);

  function clearSelection() {
    countRequest.current?.abort();
    countRequest.current = null;
    submitKey.current = null;
    setCounting(false);
    setAlbumSelection(null);
    setSelected([]);
  }

  async function selectAll() {
    if (countRequest.current || zipPreparing.current || cancelling.current)
      return;
    if (!photos.data?.next && !cursor.after) {
      setSelected([]);
      submitKey.current = null;
      setAlbumSelection(
        permission.length ? { count: permission.length, more: false } : null,
      );
      return;
    }
    const controller = new AbortController();
    countRequest.current = controller;
    setCounting(true);
    setFailure("");
    try {
      let total = 0;
      let after = "";
      let scanned = 0;
      do {
        const sheet = await photoRequest(
          `albums/${album.id}/photos?scope=participant&limit=100${after}`,
          pageSchema(photoSchema),
          { signal: controller.signal },
        );
        total += sheet.items.filter(({ can_download }) => can_download).length;
        scanned += sheet.items.length;
        after = sheet.next ? `&after=${encodeURIComponent(sheet.next)}` : "";
        // The album submission still resolves permission on the server.
        if (scanned >= 1000) break;
      } while (after);
      if (controller.signal.aborted) return;
      setSelected([]);
      submitKey.current = null;
      setAlbumSelection(
        total || after ? { count: total, more: Boolean(after) } : null,
      );
      if (!total && !after)
        setFailure("Belum ada foto asli yang diizinkan untuk diunduh.");
    } catch (error) {
      if (!controller.signal.aborted) setFailure(photoMessage(error));
    } finally {
      if (countRequest.current === controller) {
        countRequest.current = null;
        setCounting(false);
      }
    }
  }

  async function prepare(
    mode: "original" | "selection" | "album",
    ids?: string[],
  ) {
    const original = mode === "original";
    if (
      original
        ? originalPreparing.current
        : cancelling.current || zipPreparing.current
    )
      return;
    setFailure("");
    if (original) {
      originalPreparing.current = true;
      setOriginalPending(true);
      dialog.current?.close();
    } else {
      setZipPending(true);
      setZipMessage("");
      setCancelFeedback(undefined);
    }
    const snapshot = ids ? [...ids].sort() : [];
    if (!original) {
      const fingerprint = JSON.stringify([mode, snapshot]);
      if (submitKey.current?.selection !== fingerprint)
        submitKey.current = {
          selection: fingerprint,
          key: crypto.randomUUID(),
        };
    }
    const request = createPhotoDownload(
      album.id,
      mode,
      snapshot,
      original ? undefined : submitKey.current?.key,
    );
    if (!original) zipPreparing.current = request;
    try {
      const jobs = await request;
      setRequests((prior) => [jobs, ...prior]);
      if (original) notice.current?.focus();
      else if (!cancelling.current) {
        clearSelection();
        setZipMessage("ZIP masuk antrean. Pantau statusnya di daftar unduhan.");
        void cache.invalidateQueries({ queryKey: archiveKey });
      }
    } catch (error) {
      if (
        !original &&
        error instanceof CatalogError &&
        ["download_key_conflict", "download_replay_unavailable"].includes(
          error.code,
        )
      )
        submitKey.current = null;
      if (original || !cancelling.current) {
        setFailure(photoMessage(error));
        if (original) notice.current?.focus();
      }
    } finally {
      if (original) {
        originalPreparing.current = false;
        setOriginalPending(false);
      } else {
        zipPreparing.current = null;
        setZipPending(false);
      }
    }
  }

  async function forgetArchives(id?: string) {
    const keep = (job: PhotoDownload) =>
      job.mode === "original" || (id !== undefined && job.id !== id);
    setRequests((prior) =>
      prior
        .map((parts) => parts.filter(keep))
        .filter((parts) => parts.length > 0),
    );
    await cache.cancelQueries({ queryKey: archiveKey });
    cache.setQueryData<
      InfiniteData<Awaited<ReturnType<typeof listAlbumDownloads>>>
    >(
      archiveKey,
      (prior) =>
        prior && {
          ...prior,
          pages: prior.pages.map((page) => ({
            ...page,
            items: page.items.filter(keep),
          })),
        },
    );
    void cache.invalidateQueries({ queryKey: archiveKey });
  }

  async function cancelOne(id: string) {
    await cancelPhotoDownload(id);
    await forgetArchives(id);
    setCancelFeedback({ error: false, text: "Arsip ZIP dibatalkan." });
    notice.current?.focus();
  }

  async function cancelAll() {
    if (cancelling.current) return;
    cancelling.current = true;
    setCancelPending(true);
    setCancelFeedback(undefined);
    setZipMessage("");
    clearSelection();
    confirmation.current?.close();
    try {
      // Let an in-flight prepare request finish before cancelling all jobs on the server.
      await zipPreparing.current?.catch(() => undefined);
      await cancelAlbumDownloads(album.id);
      await forgetArchives();
      setCancelFeedback({
        error: false,
        text: "Pilihan dikosongkan. ZIP aktif pada album ini sudah dibatalkan.",
      });
    } catch (error) {
      setCancelFeedback({
        error: true,
        text: `Pembatalan ZIP belum terkonfirmasi. ${photoMessage(error)} Pilih Batalkan semua ZIP untuk mencoba lagi.`,
      });
    } finally {
      cancelling.current = false;
      setCancelPending(false);
    }
  }

  function toggle(id: string, checked: boolean) {
    submitKey.current = null;
    setAlbumSelection(null);
    setSelected((previous) =>
      checked ? [...previous, id] : previous.filter((item) => item !== id),
    );
  }

  return (
    <section
      className="space-y-4 border-t border-border pt-4"
      aria-label={`Foto di album ${album.title}`}
    >
      <h3 className="font-display text-2xl tracking-tight [overflow-wrap:anywhere]">
        {album.title}
      </h3>
      {photos.isPending && <LoadingState>Memuat foto…</LoadingState>}
      {photos.isError && (
        <div className="space-y-2">
          <Alert role="alert" tone="danger">
            {photoMessage(photos.error)}
          </Alert>
          <Button variant="secondary" onClick={() => void photos.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}
      {photos.isSuccess && items.length === 0 && (
        <p
          role="status"
          className="border-l-2 border-accent bg-paper p-4 text-support"
        >
          Belum ada foto yang dapat dilihat.
        </p>
      )}
      {(photos.isSuccess || hasZip) && (
        <div className="space-y-2 text-sm">
          <p className="font-bold" role="status">
            {albumSelection?.more
              ? selectedCount
                ? `Setidaknya ${selectedCount} foto dipilih`
                : "Semua foto berizin dipilih"
              : `${selectedCount} foto dipilih`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={
                zipPending ||
                cancelPending ||
                counting ||
                selectAlbum ||
                !canSelect
              }
              onClick={() => void selectAll()}
            >
              {counting ? "Menghitung pilihan…" : "Pilih semua"}
            </Button>
            <Button
              variant="quiet"
              disabled={
                zipPending ||
                cancelPending ||
                (!counting && !selectAlbum && selectedCount === 0)
              }
              onClick={clearSelection}
            >
              Kosongkan pilihan
            </Button>
            <Button
              disabled={
                zipPending ||
                cancelPending ||
                counting ||
                (!selectAlbum && selectedCount === 0)
              }
              aria-busy={zipPending}
              onClick={() =>
                void prepare(
                  selectAlbum ? "album" : "selection",
                  selectAlbum ? [] : selected,
                )
              }
            >
              {zipPending ? "Mengirim permintaan…" : "Siapkan ZIP"}
            </Button>
          </div>
          {canSelect && !selectAlbum && (
            <p className="text-support">
              Pilih foto bertanda “Pilih” untuk ZIP, atau pilih semua untuk
              mengunduh satu album.
            </p>
          )}
          {zipMessage && (
            <p className="text-support" role="status">
              {zipMessage}
            </p>
          )}
          {failure && (
            <Alert role="alert" tone="danger">
              {failure}
            </Alert>
          )}
          <a
            href={`#${downloadSection}`}
            className="inline-flex min-h-11 items-center font-bold underline underline-offset-4"
          >
            Lihat daftar unduhan
          </a>
        </div>
      )}
      {items.length > 0 && (
        <ul
          aria-label="Pratinjau foto"
          className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 2xl:grid-cols-5"
        >
          {items.map((photo, position) => (
            <li key={photo.id} className="min-w-0">
              <button
                type="button"
                aria-label={`Perbesar foto ${position + 1}`}
                aria-haspopup="dialog"
                className="block aspect-[4/3] w-full cursor-zoom-in overflow-hidden border border-border bg-paper"
                onClick={(event) => {
                  opener.current = event.currentTarget;
                  setIndex(position);
                  dialog.current?.showModal();
                }}
              >
                <GalleryThumbnail photo={photo} />
              </button>
              {photo.can_download && (
                <div className="flex flex-wrap items-center justify-between gap-x-1.5">
                  <label className="flex min-h-11 cursor-pointer items-center gap-1.5 text-xs font-bold">
                    <input
                      type="checkbox"
                      aria-label={`Pilih foto ${position + 1}`}
                      disabled={
                        zipPending || cancelPending || counting || selectAlbum
                      }
                      checked={selectAlbum || selected.includes(photo.id)}
                      onChange={(event) =>
                        toggle(photo.id, event.currentTarget.checked)
                      }
                    />
                    Pilih
                  </label>
                  <Button
                    variant="quiet"
                    className="px-1.5 py-1 text-xs"
                    aria-label={`Unduh foto asli ${position + 1}`}
                    disabled={originalPending}
                    onClick={() => void prepare("original", [photo.id])}
                  >
                    Unduh
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {photos.isSuccess && (
        <PageControls
          cursor={cursor}
          next={photos.data.next}
          label="Halaman foto"
        />
      )}
      <div
        id={downloadSection}
        ref={notice}
        tabIndex={-1}
        className="space-y-3 border-t border-border pt-4 focus:outline-none"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-2xl">Unduhan album</h3>
          <Button
            variant="secondary"
            disabled={cancelPending}
            onClick={() => confirmation.current?.showModal()}
          >
            Batalkan semua ZIP
          </Button>
        </div>
        {cancelPending && (
          <p role="status" className="text-sm text-support">
            Membatalkan ZIP…
          </p>
        )}
        {cancelFeedback && (
          <Alert
            role={cancelFeedback.error ? "alert" : "status"}
            tone={cancelFeedback.error ? "danger" : "success"}
          >
            {cancelFeedback.text}
          </Alert>
        )}
        {archives.isPending && <LoadingState>Memuat daftar ZIP…</LoadingState>}
        {archives.isError && (
          <div className="flex flex-wrap items-center gap-2">
            <Alert role="alert" tone="danger">
              {photoMessage(archives.error)}
            </Alert>
            <Button variant="secondary" onClick={() => void archives.refetch()}>
              Muat ulang daftar ZIP
            </Button>
          </div>
        )}
        {archives.isSuccess && !hasZip && (
          <p className="text-sm text-support">Belum ada arsip ZIP aktif.</p>
        )}
        <ClientDownloads
          requests={visibleRequests}
          zipLocked={cancelPending}
          onCancelZip={cancelOne}
        />
        {archives.hasNextPage && (
          <Button
            variant="quiet"
            disabled={archives.isFetchingNextPage}
            onClick={() => void archives.fetchNextPage()}
          >
            {archives.isFetchingNextPage ? "Memuat…" : "Muat ZIP lebih lama"}
          </Button>
        )}
      </div>
      <Dialog
        ref={confirmation}
        aria-labelledby={confirmTitle}
        className="max-w-md space-y-3 p-5"
      >
        <h3 id={confirmTitle} className="font-display text-2xl">
          Batalkan semua ZIP?
        </h3>
        <p className="text-support">
          Semua ZIP aktif milik Anda di album ini akan dibatalkan dan pilihan
          foto dikosongkan. File yang sudah disimpan tetap ada di perangkat
          Anda.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => confirmation.current?.close()}
          >
            Kembali
          </Button>
          <Button variant="danger" onClick={() => void cancelAll()}>
            Konfirmasi pembatalan
          </Button>
        </div>
      </Dialog>
      <ClientPhotoViewer
        dialog={dialog}
        index={index}
        photos={items}
        setIndex={setIndex}
        close={() => {
          setIndex(null);
          opener.current?.focus();
        }}
        download={(id) => void prepare("original", [id])}
        pending={originalPending}
      />
    </section>
  );
}
