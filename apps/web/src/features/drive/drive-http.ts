import { z } from "zod";

export const connectionSchema = z.object({
  oauth_enabled: z.boolean(),
  public_enabled: z.boolean(),
  picker_enabled: z.boolean(),
  connected: z.boolean(),
});
export const itemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  mime: z.string(),
  byte_size: z.number(),
  status: z.enum(["preview", "queued", "ready", "duplicate", "failed"]),
  attempts: z.number(),
  error_code: z.string().nullable(),
  retryable: z.boolean(),
});
export const previewSchema = z.object({
  id: z.uuid(),
  items: z.array(itemSchema),
  skipped: z.number(),
  truncated: z.boolean(),
});
export const jobSchema = z.object({
  id: z.uuid(),
  can_retry: z.boolean(),
  batch: z.object({
    status: z.enum([
      "receiving",
      "queued",
      "running",
      "succeeded",
      "partial",
      "failed",
    ]),
    total: z.number(),
    ready: z.number(),
    duplicates: z.number(),
    rejected: z.number(),
    created_at: z.string(),
  }),
});
export const detailSchema = jobSchema.extend({ items: z.array(itemSchema) });
export const pickerSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number(),
  developer_key: z.string().min(1),
  app_id: z.string().min(1),
});

export class DriveError extends Error {
  constructor(
    readonly code: string,
    readonly status = 0,
  ) {
    super(code);
  }
}

export async function drive<T>(
  path: string,
  schema: z.ZodType<T>,
  method = "GET",
  payload?: object,
  cancellation?: AbortSignal,
) {
  const deadline = AbortSignal.timeout(28_000);
  const signal = cancellation
    ? AbortSignal.any([deadline, cancellation])
    : deadline;
  const response = await fetch("/api/drive/" + path, {
    method,
    cache: "no-store",
    signal,
    ...(payload
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      : {}),
  }).catch((error: unknown) => {
    if (deadline.aborted) throw new DriveError("drive_timeout");
    throw error;
  });
  const data = await response.json().catch(() => null);
  if (deadline.aborted) throw new DriveError("drive_timeout");
  cancellation?.throwIfAborted();
  if (!response.ok) {
    const result = z
      .object({ error: z.object({ code: z.string() }) })
      .safeParse(data);
    throw new DriveError(
      result.success ? result.data.error.code : "drive_unavailable",
      response.status,
    );
  }
  return schema.parse(data);
}

const messages: Record<string, string> = {
  drive_timeout: "Waktu permintaan habis. Periksa koneksi dan coba kembali.",
  drive_invalid_link:
    "Gunakan tautan HTTPS file atau folder dari drive.google.com.",
  drive_source_denied:
    "File atau folder tidak dapat dibaca. Periksa izin atau pilih file melalui Google Picker.",
  drive_source_changed:
    "File sumber berubah. Tinjau ulang daftar foto sebelum memulai import baru.",
  drive_destination_denied: "Akses pengelola ke album tujuan sudah berakhir.",
  drive_public_unconfigured:
    "API key server untuk tautan publik belum dikonfigurasi.",
  drive_unconfigured: "Konfigurasi Google Drive PIJAR belum lengkap.",
  drive_reconnect:
    "Akses Google Drive tidak berlaku. Hubungkan kembali, lalu tinjau sumber foto.",
  drive_picker_unconfigured: "Google Picker belum dikonfigurasi.",
  drive_picker_unavailable:
    "Google Picker tidak dapat dibuka. Coba kembali atau gunakan tautan yang dapat diakses.",
  drive_picker_expired: "Waktu memilih file habis. Buka Google Picker kembali.",
  drive_invalid_selection: "Pilih foto dari daftar dan konfirmasi izin import.",
  drive_selection_changed:
    "Import untuk tinjauan ini sudah masuk antrean. Periksa riwayat atau buka tinjauan baru.",
  drive_preview_expired:
    "Tinjauan sudah kedaluwarsa. Periksa ulang tautan atau pilih foto lagi.",
  drive_preview_limit:
    "Batas tinjauan untuk album ini tercapai. Tunggu sebelum mencoba kembali.",
  drive_import_size: "Total pilihan melebihi 200 MiB. Kurangi jumlah foto.",
  drive_file_size: "Ukuran file berbeda atau melampaui batas.",
  drive_rate_limit:
    "Google Drive membatasi permintaan. Tunggu sebelum mencoba kembali.",
  drive_storage_unavailable: "Penyimpanan foto sementara tidak tersedia.",
  drive_retry_expired:
    "Waktu atau jumlah percobaan habis. Mulai import baru dari tinjauan.",
  drive_not_retryable: "Tidak ada file gagal yang masih dapat dicoba ulang.",
  upload_quota: "Penyimpanan organisasi mencapai batas.",
  upload_busy:
    "Antrean organisasi penuh. Tunggu import atau unggahan aktif selesai.",
  invalid_image: "Isi file tidak cocok dengan format foto yang didukung.",
};

export function driveMessage(error: unknown) {
  if (error instanceof DriveError)
    return (
      messages[error.code] ??
      (error.status === 401
        ? "Sesi PIJAR telah berakhir. Masuk kembali."
        : error.status === 403 || error.status === 404
          ? "Data import tidak tersedia untuk akun ini."
          : "Import Google Drive belum dapat diproses. Coba lagi.")
    );
  return "Google Drive sedang tidak tersedia. Coba kembali.";
}

export type Preview = z.infer<typeof previewSchema>;
export type Job = z.infer<typeof jobSchema>;
export type PickerToken = z.infer<typeof pickerSchema>;
export function active(job: Job) {
  return ["queued", "running", "receiving"].includes(job.batch.status);
}
