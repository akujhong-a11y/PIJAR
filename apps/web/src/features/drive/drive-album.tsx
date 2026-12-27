"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/button";
import { ProgressBar } from "@/components/feedback";
import { choiceClass } from "@/components/input";
import {
  Field,
  PageControls,
  fieldClass,
  useCursor,
} from "@/features/catalog/catalog-controls";
import { pageSchema } from "@/features/catalog/catalog-http";
import {
  active,
  connectionSchema,
  detailSchema,
  drive,
  DriveError,
  driveMessage,
  itemSchema,
  jobSchema,
  pickerSchema,
  previewSchema,
  type Preview,
} from "./drive-http";
import { openPicker } from "./google-picker";
import { DrivePreviewImage, DrivePreviewSkeleton } from "./drive-preview-image";

const batchStates = {
  receiving: "Menerima file",
  queued: "Dalam antrean",
  running: "Memproses",
  succeeded: "Selesai",
  partial: "Selesai sebagian",
  failed: "Gagal",
};
const itemStates = {
  preview: "Siap dipilih",
  queued: "Dalam antrean",
  ready: "Tersimpan",
  duplicate: "Duplikat",
  failed: "Gagal",
};
const maxImportBytes = 200 * 1024 * 1024;
const previewPageSize = 12;
type ImportSelection = { id: string; items: string[]; attest: boolean };

function sizeText(size: number) {
  const unit = size >= 1024 ** 2 ? "MiB" : size >= 1024 ? "KiB" : "B";
  const scale = unit === "MiB" ? 1024 ** 2 : unit === "KiB" ? 1024 : 1;
  return `${(size / scale).toLocaleString("id-ID", { maximumFractionDigits: 2 })} ${unit}`;
}

function Notice({ error }: { error: unknown }) {
  return (
    <p role="alert" className="text-sm font-semibold">
      {driveMessage(error)}
    </p>
  );
}

function DriveSetup({
  publicEnabled,
  oauthEnabled,
  pickerEnabled,
}: {
  publicEnabled: boolean;
  oauthEnabled: boolean;
  pickerEnabled: boolean;
}) {
  return (
    <details
      open={!publicEnabled && !oauthEnabled}
      className="max-w-xl space-y-2 rounded-sm border border-border bg-paper px-3 py-2 text-sm"
    >
      <summary className="cursor-pointer font-bold">
        Konfigurasi Google Drive
      </summary>
      <ul className="space-y-2 px-1 text-support">
        {!publicEnabled && (
          <li>
            Tautan publik memerlukan Google Drive API aktif,{" "}
            <code className="break-all">GOOGLE_DRIVE_API_KEY</code> dan{" "}
            <code className="break-all">GOOGLE_DRIVE_ENCRYPTION_KEY</code> di{" "}
            <code>.env</code>.
          </li>
        )}
        {!oauthEnabled && (
          <li>
            Untuk koneksi Drive, gunakan client OAuth Web application terpisah.
            Isi <code className="break-all">GOOGLE_DRIVE_CLIENT_ID</code>,{" "}
            <code className="break-all">GOOGLE_DRIVE_CLIENT_SECRET</code> dan{" "}
            <code className="break-all">GOOGLE_DRIVE_ENCRYPTION_KEY</code>.
            Callback pada setup lokal standar adalah{" "}
            <code className="break-all">
              http://localhost:3100/api/drive/oauth/callback
            </code>
            .
          </li>
        )}
        {!pickerEnabled && (
          <li>
            Untuk memilih file privat, aktifkan Google Picker API. Isi{" "}
            <code className="break-all">GOOGLE_DRIVE_PICKER_API_KEY</code> dan{" "}
            <code className="break-all">GOOGLE_DRIVE_PROJECT_NUMBER</code>.
          </li>
        )}
        <li>
          Setelah mengisi konfigurasi lokal, jalankan{" "}
          <code className="break-words">
            docker compose up -d --no-build --no-deps --force-recreate --wait
            api worker
          </code>
          , lalu muat ulang halaman ini.
        </li>
      </ul>
    </details>
  );
}

export function DriveAlbum({ albumId }: { albumId: string }) {
  const sourceTitle = useId();
  const [preferredMode, setPreferredMode] = useState<"public" | "authorized">(
    "public",
  );
  const [url, setUrl] = useState("");
  const [review, setReview] = useState<Preview>();
  const [detail, setDetail] = useState<string>();
  const [providerNotice, setProviderNotice] = useState<string>();
  const pickerRequest = useRef<AbortController>(null);
  const sourceInput = useRef<HTMLInputElement>(null);
  const cache = useQueryClient();
  const base = `albums/${albumId}`;
  const connection = useQuery({
    queryKey: ["drive-connection", albumId],
    queryFn: () => drive(`${base}/connection`, connectionSchema),
  });
  const publicEnabled = connection.data?.public_enabled === true;
  const oauthEnabled = connection.data?.oauth_enabled === true;
  const authorizedEnabled = oauthEnabled && connection.data?.connected === true;
  const preferredAvailable =
    preferredMode === "public" ? publicEnabled : authorizedEnabled;
  const mode = preferredAvailable
    ? preferredMode
    : authorizedEnabled
      ? "authorized"
      : "public";
  const canPreview = publicEnabled || authorizedEnabled;
  const linkPreview = useMutation({
    mutationFn: () =>
      drive(`${base}/preview`, previewSchema, "POST", {
        mode,
        url: url.trim(),
      }),
    onSuccess: setReview,
  });
  const choose = useMutation({
    mutationFn: async (signal: AbortSignal) => {
      const token = await drive(
        `${base}/picker`,
        pickerSchema,
        "POST",
        undefined,
        signal,
      );
      const files = await openPicker(token, signal);
      if (files.length)
        return drive(
          `${base}/preview`,
          previewSchema,
          "POST",
          {
            mode: "authorized",
            files,
          },
          signal,
        );
    },
    onSuccess: (result, signal) => {
      if (signal.aborted) return;
      if (result) setReview(result);
      else setProviderNotice("Pemilihan di Google Picker dibatalkan.");
    },
  });
  useEffect(() => () => pickerRequest.current?.abort(), []);
  const connect = useMutation({
    mutationFn: async () => {
      const result = await drive(
        `${base}/connect`,
        z.object({ url: z.url() }),
        "POST",
      );
      const destination = new URL(result.url);
      if (
        destination.origin !== "https://accounts.google.com" ||
        destination.pathname !== "/o/oauth2/v2/auth" ||
        destination.username ||
        destination.password
      )
        throw new DriveError("drive_unavailable");
      window.location.assign(destination.href);
    },
  });
  const disconnect = useMutation({
    mutationFn: () =>
      drive(
        `${base}/connection`,
        z.object({ provider_revoked: z.boolean() }),
        "DELETE",
      ),
    onSuccess: ({ provider_revoked }) => {
      setReview(undefined);
      setProviderNotice(
        provider_revoked
          ? "Akses Google Drive dilepas."
          : "Akses di PIJAR dilepas. Periksa izin aplikasi di akun Google untuk mencabut akses di Google.",
      );
      cache.setQueryData<z.infer<typeof connectionSchema>>(
        ["drive-connection", albumId],
        (previous) => previous && { ...previous, connected: false },
      );
      void cache.invalidateQueries({ queryKey: ["drive-connection", albumId] });
    },
  });
  const start = useMutation({
    mutationFn: ({ id, ...selection }: ImportSelection) =>
      drive(`imports/${id}`, jobSchema, "POST", selection),
    onSuccess: (job) => {
      setReview(undefined);
      setDetail(job.id);
      void cache.invalidateQueries({ queryKey: ["drive-history", albumId] });
    },
  });
  const busy =
    linkPreview.isPending ||
    choose.isPending ||
    connect.isPending ||
    disconnect.isPending ||
    start.isPending;
  const error =
    linkPreview.error ?? choose.error ?? connect.error ?? disconnect.error;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !canPreview || !url.trim()) return;
    choose.reset();
    start.reset();
    setProviderNotice(undefined);
    setReview(undefined);
    linkPreview.mutate();
  }

  return (
    <div className="grid min-w-0 gap-6 border-t border-border pt-5">
      <section aria-labelledby={sourceTitle} className="space-y-3">
        <h2 className="text-lg font-extrabold" id={sourceTitle}>
          Import Google Drive
        </h2>
        {connection.isPending && (
          <p role="status">Memeriksa konfigurasi Drive…</p>
        )}
        {connection.isError && <Notice error={connection.error} />}
        {connection.data && (
          <>
            <p className="text-sm text-support">
              JPEG dan PNG hingga 10 MiB per file. Foto disimpan privat di album
              tujuan.
            </p>
            {(!publicEnabled ||
              !oauthEnabled ||
              !connection.data.picker_enabled) && (
              <DriveSetup
                publicEnabled={publicEnabled}
                oauthEnabled={oauthEnabled}
                pickerEnabled={connection.data.picker_enabled}
              />
            )}
            {connection.data.connected && (
              <p className="text-sm text-support">Akses Google Drive aktif.</p>
            )}
            {connection.data.oauth_enabled && (
              <div className="flex flex-wrap gap-3">
                {connection.data.connected ? (
                  <>
                    <Button
                      type="button"
                      disabled={busy || !connection.data.picker_enabled}
                      onClick={() => {
                        linkPreview.reset();
                        start.reset();
                        setProviderNotice(undefined);
                        const request = new AbortController();
                        pickerRequest.current = request;
                        choose.mutate(request.signal);
                      }}
                    >
                      Pilih foto melalui Google Picker
                    </Button>
                    <Button
                      type="button"
                      disabled={busy}
                      onClick={() => connect.mutate()}
                    >
                      Hubungkan ulang
                    </Button>
                    <Button
                      type="button"
                      disabled={busy}
                      onClick={() => disconnect.mutate()}
                    >
                      Putuskan Google Drive
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => connect.mutate()}
                  >
                    Hubungkan Google Drive
                  </Button>
                )}
              </div>
            )}
            {providerNotice && (
              <p role="status" className="text-sm">
                {providerNotice}
              </p>
            )}
            {!canPreview && (
              <p role="status" className="text-sm">
                Tautan bisa diisi sekarang. Aktifkan akses tautan publik atau
                hubungkan Google Drive untuk meninjau foto.
              </p>
            )}
            <form className="grid max-w-xl gap-3" onSubmit={submit}>
              <Field label="Akses sumber">
                <select
                  className={fieldClass}
                  value={mode}
                  disabled={!canPreview || busy}
                  onChange={(event) => {
                    setPreferredMode(
                      event.target.value === "authorized"
                        ? "authorized"
                        : "public",
                    );
                    setReview(undefined);
                  }}
                >
                  <option value="public" disabled={!publicEnabled}>
                    Tautan publik
                  </option>
                  <option value="authorized" disabled={!authorizedEnabled}>
                    File yang diberikan akses ke PIJAR
                  </option>
                </select>
              </Field>
              <p className="text-sm text-support">
                Akses Drive berlaku per file yang dipilih. Isi folder privat
                mungkin perlu dipilih satu per satu melalui Picker.
              </p>
              <Field label="Tautan file atau folder Google Drive">
                <input
                  ref={sourceInput}
                  type="url"
                  required
                  readOnly={busy}
                  maxLength={1000}
                  className={fieldClass}
                  value={url}
                  placeholder="https://drive.google.com/…"
                  onChange={(event) => {
                    setUrl(event.target.value);
                    setReview(undefined);
                  }}
                />
              </Field>
              <div>
                <Button
                  type="submit"
                  disabled={!canPreview || busy || !url.trim()}
                  aria-busy={linkPreview.isPending}
                >
                  {linkPreview.isPending
                    ? "Memeriksa sumber…"
                    : "Tinjau daftar foto"}
                </Button>
              </div>
              <p role="status" className="sr-only">
                {linkPreview.isPending && "Memeriksa sumber Google Drive."}
              </p>
            </form>
          </>
        )}
        {choose.isPending && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="status" className="text-sm">
              Menunggu pilihan foto dari Google Drive…
            </p>
            <Button
              onClick={() => {
                pickerRequest.current?.abort();
                choose.reset();
                setProviderNotice("Pemilihan di Google Picker dibatalkan.");
              }}
            >
              Batalkan pemilihan Picker
            </Button>
          </div>
        )}
        {error && <Notice error={error} />}
      </section>
      {linkPreview.isPending && <DrivePreviewSkeleton />}
      {review && (
        <Review
          key={review.id}
          preview={review}
          busy={busy}
          submitting={start.isPending}
          error={start.variables?.id === review.id ? start.error : null}
          onChange={() => start.reset()}
          onCancel={() => {
            setReview(undefined);
            start.reset();
            setProviderNotice("Tinjauan foto ditutup.");
            sourceInput.current?.focus();
          }}
          onStart={start.mutate}
        />
      )}
      <History albumId={albumId} detail={detail} setDetail={setDetail} />
    </div>
  );
}

function Review({
  preview,
  busy,
  submitting,
  error,
  onChange,
  onCancel,
  onStart,
}: {
  preview: Preview;
  busy: boolean;
  submitting: boolean;
  error: unknown;
  onChange: () => void;
  onCancel: () => void;
  onStart: (selection: ImportSelection) => void;
}) {
  const titleId = useId();
  const [selected, setSelected] = useState(new Set<string>());
  const [attest, setAttest] = useState(false);
  const [page, setPage] = useState(0);
  const pageCount = Math.ceil(preview.items.length / previewPageSize);
  const pageItems = preview.items.slice(
    page * previewPageSize,
    (page + 1) * previewPageSize,
  );
  const chosen = preview.items.filter((photo) => selected.has(photo.id));
  const bytes = chosen.reduce((total, photo) => total + photo.byte_size, 0);
  function changeSelection(update: (previous: Set<string>) => Set<string>) {
    setSelected(update);
    setAttest(false);
    onChange();
  }
  return (
    <section
      className="space-y-3 border-t border-border pt-5"
      aria-labelledby={titleId}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold" id={titleId}>
          Tinjau foto sebelum import
        </h2>
        <Button disabled={busy} onClick={onCancel}>
          Batalkan tinjauan
        </Button>
      </div>
      {preview.truncated && (
        <p role="status" className="text-sm">
          Daftar mencapai batas tinjauan. Pilih folder yang lebih kecil untuk
          memeriksa sisanya.
        </p>
      )}
      {preview.skipped > 0 && (
        <p className="text-sm text-support">
          {preview.skipped} file dilewati karena format, ukuran, atau izin.
        </p>
      )}
      {!preview.items.length ? (
        <p>Belum ada foto yang dapat diimpor dari sumber ini.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              disabled={busy || selected.size === preview.items.length}
              onClick={() =>
                changeSelection(
                  () => new Set(preview.items.map(({ id }) => id)),
                )
              }
            >
              Pilih semua foto
            </Button>
            <Button
              type="button"
              disabled={busy || selected.size === 0}
              onClick={() => changeSelection(() => new Set())}
            >
              Batalkan semua
            </Button>
          </div>
          <p role="status" className="text-sm text-support">
            {selected.size} dari {preview.items.length} foto dipilih · Total{" "}
            {sizeText(bytes)}
          </p>
          <ul
            className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-3"
            aria-label="Daftar foto Drive"
          >
            {pageItems.map((item) => (
              <li key={item.id} className="min-w-0">
                <DrivePreviewImage
                  src={`/api/drive/imports/${preview.id}/items/${item.id}/thumbnail`}
                  name={item.name}
                />
                <label className="flex min-h-11 items-start gap-2 py-2 text-sm">
                  <input
                    type="checkbox"
                    className={`mt-1 ${choiceClass}`}
                    disabled={busy}
                    checked={selected.has(item.id)}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      changeSelection((previous) => {
                        const next = new Set(previous);
                        if (checked) next.add(item.id);
                        else next.delete(item.id);
                        return next;
                      });
                    }}
                  />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {item.name}
                    <span className="block text-xs text-support">
                      {sizeText(item.byte_size)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {pageCount > 1 && (
            <nav
              aria-label="Halaman foto Drive"
              className="flex flex-wrap items-center gap-2"
            >
              <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
                Sebelumnya
              </Button>
              <span role="status" className="text-sm text-support">
                Halaman {page + 1} dari {pageCount}
              </span>
              <Button
                disabled={page + 1 === pageCount}
                onClick={() => setPage(page + 1)}
              >
                Berikutnya
              </Button>
            </nav>
          )}
          <label className="flex min-h-11 items-start gap-3 py-2 text-sm">
            <input
              type="checkbox"
              className={`mt-1 ${choiceClass}`}
              checked={attest}
              disabled={busy || !chosen.length}
              onChange={(e) => setAttest(e.target.checked)}
            />
            <span>
              Saya memiliki izin untuk menyalin foto yang dipilih ke album PIJAR
              ini.
            </span>
          </label>
          {bytes > maxImportBytes && (
            <p role="alert">
              Total melebihi batas 200 MiB. Kurangi pilihan foto.
            </p>
          )}
          <Button
            type="button"
            disabled={
              !attest || !chosen.length || bytes > maxImportBytes || busy
            }
            aria-busy={submitting}
            onClick={() =>
              onStart({
                id: preview.id,
                items: chosen.map(({ id }) => id),
                attest,
              })
            }
          >
            {submitting ? "Menyiapkan antrean…" : "Mulai import"}
          </Button>
          {Boolean(error) && <Notice error={error} />}
        </>
      )}
    </section>
  );
}

function History({
  albumId,
  detail,
  setDetail,
}: {
  albumId: string;
  detail: string | undefined;
  setDetail: (id?: string) => void;
}) {
  const titleId = useId();
  const cache = useQueryClient();
  const cursor = useCursor();
  const history = useQuery({
    queryKey: ["drive-history", albumId, cursor.after],
    queryFn: () =>
      drive(`albums/${albumId}/imports?${cursor.query}`, pageSchema(jobSchema)),
    refetchInterval: ({ state }) =>
      state.data?.items.some(active) ? 3500 : false,
  });
  const saved = history.data?.items
    .filter((job) => job.batch.ready > 0)
    .map((job) => `${job.id}:${job.batch.ready}`)
    .join(",");
  useEffect(() => {
    if (saved)
      void cache.invalidateQueries({ queryKey: ["photo-list", albumId] });
  }, [albumId, cache, saved]);

  return (
    <section
      aria-labelledby={titleId}
      className="space-y-3 border-t border-border pt-5"
    >
      <h2 className="text-lg font-extrabold" id={titleId}>
        Riwayat import
      </h2>
      {history.isPending && <p role="status">Memuat riwayat import…</p>}
      {history.isError && <Notice error={history.error} />}
      {history.data && (
        <>
          {!history.data.items.length && (
            <p className="text-sm text-support">
              Belum ada import Drive pada album ini.
            </p>
          )}
          <ul className="divide-y divide-border">
            {history.data.items.map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="text-sm">
                  {new Date(job.batch.created_at).toLocaleString("id-ID")} ·{" "}
                  {batchStates[job.batch.status]} · {job.batch.ready}/
                  {job.batch.total} tersimpan
                </span>
                <Button
                  type="button"
                  aria-expanded={detail === job.id}
                  onClick={() =>
                    setDetail(detail === job.id ? undefined : job.id)
                  }
                >
                  Rincian import
                </Button>
              </li>
            ))}
          </ul>
          <PageControls cursor={cursor} next={history.data.next} />
        </>
      )}
      {detail && (
        <ImportDetail key={detail} identifier={detail} albumId={albumId} />
      )}
    </section>
  );
}

function ImportDetail({
  identifier,
  albumId,
}: {
  identifier: string;
  albumId: string;
}) {
  const cache = useQueryClient();
  const result = useQuery({
    queryKey: ["drive-detail", identifier],
    queryFn: () => drive(`imports/${identifier}`, detailSchema),
    refetchInterval: ({ state }) =>
      state.data && active(state.data) ? 2500 : false,
  });
  const retry = useMutation({
    mutationFn: () => drive(`imports/${identifier}/retry`, jobSchema, "POST"),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["drive-detail", identifier] });
      void cache.invalidateQueries({ queryKey: ["drive-history", albumId] });
    },
  });
  if (result.isPending) return <p role="status">Memuat rincian file…</p>;
  if (result.isError) return <Notice error={result.error} />;
  const { batch, items, can_retry } = result.data;
  const processed = batch.ready + batch.duplicates + batch.rejected;
  return (
    <div className="space-y-3 border border-border p-3 sm:p-4">
      <p role="status" className="text-sm font-bold">
        {batchStates[batch.status]} · {batch.ready} tersimpan ·{" "}
        {batch.duplicates} duplikat · {batch.rejected} gagal
      </p>
      <ProgressBar
        value={processed}
        max={Math.max(1, batch.total)}
        aria-label="Progres import Drive"
      />
      <ul
        className="max-h-80 divide-y divide-border overflow-auto"
        aria-label="Status setiap file"
      >
        {items.map((item: z.infer<typeof itemSchema>) => (
          <li key={item.id} className="py-2 text-sm">
            <p className="font-semibold [overflow-wrap:anywhere]">
              {item.name}
            </p>
            <p className="text-support">
              {itemStates[item.status]} · {item.attempts} percobaan
            </p>
            {item.error_code && (
              <p>{driveMessage(new DriveError(item.error_code))}</p>
            )}
          </li>
        ))}
      </ul>
      {can_retry && !active(result.data) && (
        <Button
          type="button"
          disabled={retry.isPending}
          onClick={() => retry.mutate()}
        >
          Coba ulang file yang gagal
        </Button>
      )}
      {retry.isError && <Notice error={retry.error} />}
    </div>
  );
}
