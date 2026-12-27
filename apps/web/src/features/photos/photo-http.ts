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

export const batchPending = (batch: Batch) =>
  batch.status === "queued" ||
  batch.status === "running" ||
  batch.status === "receiving";

export async function photoRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
) {
  const response = await fetch("/api/photos/" + path, {
    cache: "no-store",
    ...init,
    signal: AbortSignal.timeout(
      init?.body instanceof FormData ? 95_000 : 16_000,
    ),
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
