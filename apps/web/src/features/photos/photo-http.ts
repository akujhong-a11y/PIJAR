import { z } from "zod";
import { CatalogError } from "@/features/catalog/catalog-http";

export const batchSchema = z.object({
  id: z.uuid(),
  album_id: z.uuid(),
  status: z.enum([
    "receiving",
    "queued",
    "running",
    "succeeded",
    "partial",
    "failed",
  ]),
  source: z.enum(["images", "zip"]),
  attempts: z.number(),
  total: z.number(),
  ready: z.number(),
  duplicates: z.number(),
  rejected: z.number(),
  error_code: z.string().nullable(),
  can_retry: z.boolean(),
  created_at: z.string(),
});

export const photoSchema = z.object({
  id: z.uuid(),
  width: z.number(),
  height: z.number(),
  mime: z.string(),
  created_at: z.string(),
  participant_visible: z.boolean().optional(),
  can_download: z.boolean().optional(),
});

export type Batch = z.infer<typeof batchSchema>;
export type Photo = z.infer<typeof photoSchema>;

const messages: Record<string, string> = {
  upload_size: "Ukuran file atau unggahan melebihi batas.",
  upload_type:
    "Format atau isi file tidak sesuai. Gunakan JPEG, PNG, atau ZIP sesuai pilihan.",
  upload_fields: "Pilih file dan konfirmasi izin pemrosesan.",
  upload_busy:
    "Slot unggahan sedang penuh. Coba kembali setelah unggahan aktif selesai.",
  upload_quota: "Kapasitas penyimpanan organisasi sudah mencapai batas.",
  upload_key_conflict:
    "Isi unggahan berubah. Pilih kembali file untuk memulai unggahan baru.",
  upload_not_retryable: "Unggahan ini sudah tidak dapat diproses ulang.",
  staging_failed:
    "File belum tersimpan lengkap. Pilih ulang file untuk mengirimnya kembali.",
  processing_unavailable:
    "Pemrosesan terhenti. Anda dapat mencoba lagi sebelum masa percobaan habis.",
  processing_failed: "Pemrosesan berhenti setelah batas percobaan tercapai.",
  retry_expired: "Masa percobaan ulang telah habis.",
  unsafe_archive: "ZIP ditolak karena isi atau batas keamanannya tidak sesuai.",
  invalid_image: "Sebagian atau seluruh gambar tidak dapat dibaca.",
  download_empty: "Belum ada foto asli yang diizinkan untuk diunduh.",
  download_split_selection:
    "Album melebihi batas satu permintaan. Pilih beberapa foto per halaman, siapkan ZIP, lalu lanjutkan ke halaman berikutnya.",
  download_file_too_large:
    "Ada foto yang melebihi batas ZIP. Unduh foto tersebut satuan atau buat pilihan yang lebih kecil.",
  download_expired: "Tautan unduhan sudah kedaluwarsa. Siapkan unduhan baru.",
  download_cancelled: "Arsip ZIP sudah dibatalkan. Siapkan unduhan baru.",
  download_key_conflict:
    "Permintaan ZIP ini sudah tercatat. Coba siapkan kembali.",
  download_replay_unavailable:
    "Permintaan sebelumnya sudah tidak memiliki ZIP aktif. Coba siapkan kembali.",
  download_busy:
    "Antrean unduhan sedang penuh. Coba lagi setelah beberapa saat.",
  download_storage: "Penyimpanan foto belum tersedia. Coba lagi.",
  rate_limited: "Terlalu banyak permintaan. Tunggu sebentar dan coba lagi.",
  download_permission_confirmation:
    "Bagikan semua foto pilihan dan konfirmasi izin atas metadata asli.",
};

export function photoMessage(error: unknown): string {
  if (error instanceof CatalogError) {
    if (messages[error.code]) return messages[error.code];
    if (error.status === 401)
      return "Sesi berakhir. Masuk kembali untuk melanjutkan.";
    if (error.status === 403 || error.status === 404)
      return "Anda tidak memiliki akses untuk tindakan ini.";
    if (error.status === 413) return messages.upload_size;
    if (error.status === 415) return messages.upload_type;
  }
  return "Layanan foto tidak tersedia. Coba kembali.";
}

export const downloadSchema = z.object({
  id: z.uuid(),
  mode: z.enum(["original", "zip"]),
  status: z.enum(["queued", "running", "ready", "failed"]),
  total: z.number(),
  progress: z.number(),
  can_retry: z.boolean(),
  error_code: z.string().nullable(),
  expires_at: z.iso.datetime({ offset: true }),
});
export type PhotoDownload = z.infer<typeof downloadSchema>;

export function cancelAlbumDownloads(albumId: string) {
  return photoRequest(`albums/${albumId}/downloads/cancel`, z.null(), {
    method: "POST",
  });
}

export function cancelPhotoDownload(downloadId: string) {
  return photoRequest(`downloads/${downloadId}/cancel`, z.null(), {
    method: "POST",
  });
}

export function listAlbumDownloads(
  albumId: string,
  after: string | null,
  signal: AbortSignal,
) {
  const query = after ? `?after=${encodeURIComponent(after)}` : "";
  return photoRequest(
    `albums/${albumId}/downloads${query}`,
    z.object({
      items: z.array(downloadSchema),
      next: z.string().nullable(),
    }),
    { signal },
  );
}

export function createPhotoDownload(
  albumId: string,
  mode: "original" | "selection" | "album",
  ids: string[] = [],
  key?: string,
) {
  return photoRequest(`albums/${albumId}/downloads`, z.array(downloadSchema), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify({ mode, photo_ids: ids }),
  });
}

export function setPhotoDownloadPermission(
  albumId: string,
  ids: string[],
  enabled: boolean,
) {
  return photoRequest(
    `albums/${albumId}/download-permissions`,
    z.object({ updated: z.number() }),
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        photo_ids: ids,
        enabled,
        acknowledge_metadata: enabled,
      }),
    },
  );
}

export const batchPending = (batch: Batch) =>
  batch.status === "queued" ||
  batch.status === "running" ||
  batch.status === "receiving";

export async function photoRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
) {
  const timeout = AbortSignal.timeout(
    init?.body instanceof FormData ? 95_000 : 16_000,
  );
  const response = await fetch("/api/photos/" + path, {
    cache: "no-store",
    ...init,
    signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = z
      .object({ error: z.object({ code: z.string() }) })
      .safeParse(data);
    throw new CatalogError(
      response.status,
      parsed.success ? parsed.data.error.code : "unavailable",
    );
  }
  return schema.parse(data);
}
