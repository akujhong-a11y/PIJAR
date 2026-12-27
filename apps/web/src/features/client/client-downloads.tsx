"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { ProgressBar } from "@/components/feedback";
import { CatalogError } from "@/features/catalog/catalog-http";
import {
  downloadSchema,
  photoMessage,
  photoRequest,
  type PhotoDownload,
} from "@/features/photos/photo-http";

export function ClientDownloads({
  requests,
  zipLocked,
  onCancelZip,
}: {
  requests: PhotoDownload[][];
  zipLocked: boolean;
  onCancelZip: (id: string) => Promise<void>;
}) {
  const [limit, setLimit] = useState(4);
  if (!requests.length) return null;
  return (
    <section
      aria-label="Unduhan yang disiapkan"
      className="divide-y divide-border border-y border-border"
    >
      {requests.slice(0, limit).map((parts) => (
        <div key={parts[0].id} className="space-y-2 py-3">
          <h4 className="text-sm font-extrabold">
            {parts[0].mode === "original"
              ? "Foto asli"
              : parts.length > 1
                ? `Arsip ZIP dibagi menjadi ${parts.length} bagian`
                : "Arsip ZIP"}
          </h4>
          {parts.length > 1 && (
            <p className="text-sm text-support">
              Simpan setiap bagian secara terpisah.
            </p>
          )}
          <ul className="space-y-2">
            {parts.map((job, index) => (
              <DownloadPart
                key={job.id}
                initial={job}
                position={parts.length > 1 ? index + 1 : undefined}
                locked={zipLocked && job.mode === "zip"}
                onCancelZip={onCancelZip}
              />
            ))}
          </ul>
        </div>
      ))}
      {requests.length > limit && (
        <Button variant="quiet" onClick={() => setLimit((count) => count + 4)}>
          Tampilkan unduhan lain
        </Button>
      )}
    </section>
  );
}

function DownloadPart({
  initial,
  position,
  locked,
  onCancelZip,
}: {
  initial: PhotoDownload;
  position?: number;
  locked: boolean;
  onCancelZip: (id: string) => Promise<void>;
}) {
  const path = `downloads/${initial.id}`;
  const cache = useQueryClient();
  const queryKey = ["photo-download", initial.id];
  const [pending, setPending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean }>();
  const state = useQuery({
    queryKey,
    queryFn: async () => {
      try {
        return await photoRequest(path, downloadSchema);
      } catch (error) {
        const last = cache.getQueryData<PhotoDownload>(queryKey) ?? initial;
        if (
          error instanceof CatalogError &&
          error.status === 404 &&
          Date.parse(last.expires_at) <= Date.now()
        ) {
          throw new CatalogError(410, "download_expired");
        }
        throw error;
      }
    },
    initialData: initial,
    refetchOnWindowFocus: true,
    refetchInterval: ({ state }) =>
      state.status === "error"
        ? false
        : state.data?.status === "ready"
          ? 15000
          : state.data?.status === "failed"
            ? false
            : 2000,
  });
  async function retry() {
    setPending(true);
    setMessage(undefined);
    try {
      await photoRequest(path + "/retry", downloadSchema, { method: "POST" });
      await state.refetch();
    } catch (error) {
      setMessage({ text: photoMessage(error), error: true });
    } finally {
      setPending(false);
    }
  }

  async function cancel() {
    setCancelling(true);
    setMessage(undefined);
    try {
      await onCancelZip(initial.id);
    } catch (error) {
      setMessage({
        text: `Pembatalan ZIP belum terkonfirmasi. ${photoMessage(error)}`,
        error: true,
      });
    } finally {
      setCancelling(false);
    }
  }

  const job = state.data;
  const ready = job.status === "ready";
  const failed = job.status === "failed";
  const statusError = state.error instanceof CatalogError ? state.error : null;
  const expired = statusError?.code === "download_expired";
  const canCancel =
    job.mode === "zip" &&
    !locked &&
    !(statusError && [401, 403, 404, 410].includes(statusError.status));
  const label = position
    ? `Bagian ${position} · ${job.total} foto`
    : job.mode === "original"
      ? "Satu foto"
      : `${job.total} foto`;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0 max-w-full flex-1 space-y-1 text-sm">
        <p className="font-bold">{label}</p>
        <p className="text-support" role="status">
          {expired
            ? "Arsip kedaluwarsa"
            : state.isError
              ? photoMessage(state.error)
              : ready
                ? "Siap disimpan"
                : failed
                  ? "Arsip gagal disiapkan"
                  : job.status === "queued"
                    ? "Menunggu giliran"
                    : job.progress === job.total
                      ? "Menyimpan arsip"
                      : `Menyiapkan ${job.progress} dari ${job.total} foto`}
        </p>
        {!ready && !failed && !state.isError && (
          <ProgressBar
            aria-label={`Kemajuan ${label}`}
            value={job.progress}
            max={job.total}
          />
        )}
        {message && (
          <p
            role={message.error ? "alert" : "status"}
            className={message.error ? "text-danger-ink" : "text-support"}
          >
            {message.text}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {locked || cancelling ? null : state.isError ? (
          !(
            state.error instanceof CatalogError &&
            [401, 403, 404, 410].includes(state.error.status)
          ) && (
            <Button variant="secondary" onClick={() => void state.refetch()}>
              Periksa lagi
            </Button>
          )
        ) : failed && job.can_retry ? (
          <Button
            variant="secondary"
            onClick={() => void retry()}
            disabled={pending}
          >
            Coba siapkan ulang
          </Button>
        ) : ready ? (
          <Button asChild variant="secondary">
            <a
              href={`/api/photos/${path}/file`}
              download
              onClick={(event) => {
                if (pending) {
                  event.preventDefault();
                  return;
                }
                event.preventDefault();
                const link = event.currentTarget;
                setPending(true);
                setMessage(undefined);
                void (async () => {
                  try {
                    const response = await fetch(link.href, {
                      method: "HEAD",
                      cache: "no-store",
                      signal: AbortSignal.timeout(12_000),
                    });
                    if (!response.ok)
                      throw new CatalogError(
                        response.status,
                        response.status === 410
                          ? "download_expired"
                          : response.status === 503
                            ? "download_storage"
                            : "unavailable",
                      );
                    if (!link.isConnected) return;
                    const native = document.createElement("a");
                    native.href = link.href;
                    native.download = "";
                    document.body.appendChild(native);
                    native.click();
                    native.remove();
                    setMessage({
                      text: "Ikuti status transfer di daftar unduhan browser.",
                      error: false,
                    });
                  } catch (error) {
                    setMessage({ text: photoMessage(error), error: true });
                    void state.refetch();
                  } finally {
                    setPending(false);
                  }
                })();
              }}
              aria-busy={pending}
            >
              <Download size={16} aria-hidden />{" "}
              {pending
                ? "Memeriksa…"
                : position
                  ? `Simpan bagian ${position}`
                  : "Simpan file"}
            </a>
          </Button>
        ) : null}
        {canCancel && (
          <Button
            variant="quiet"
            disabled={cancelling}
            aria-busy={cancelling}
            onClick={() => void cancel()}
          >
            {cancelling ? "Membatalkan…" : "Batalkan"}
          </Button>
        )}
      </div>
    </li>
  );
}
