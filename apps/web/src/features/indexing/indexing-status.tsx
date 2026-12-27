"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/button";
import { textLink } from "@/features/catalog/catalog-controls";

const states = {
  queued: "Dalam antrean",
  running: "Sedang diproses",
  succeeded: "Selesai",
  skipped: "Dilewati",
  failed: "Gagal",
  blocked: "Model tidak tersedia",
  cancelled: "Dibatalkan",
} as const;

const errors: Record<string, string> = {
  model_unavailable: "Model untuk job ini tidak aktif.",
  consent_unavailable: "Persetujuan yang diperlukan sudah tidak berlaku.",
  storage_unavailable: "Foto privat tidak dapat dibaca sementara.",
  invalid_photo: "File foto tidak dapat divalidasi.",
  no_face: "Tidak ada wajah layak pada area yang disetujui.",
  ambiguous_crop: "Area yang disetujui berisi lebih dari satu kandidat.",
  invalid_detection: "Keluaran detektor tidak valid.",
  invalid_embedding: "Keluaran embedding tidak valid.",
  provider_failed: "Model belum berhasil memproses area ini.",
  attempts_exhausted: "Job telah mencapai batas percobaan.",
};

const job = z.object({
  id: z.uuid(),
  model_id: z.string(),
  model_version: z.string(),
  state: z.enum([
    "queued",
    "running",
    "succeeded",
    "skipped",
    "failed",
    "blocked",
    "cancelled",
  ]),
  attempts: z.number(),
  retryable: z.boolean(),
  failure: z.string().nullable(),
});

const status = z.object({
  available: z.boolean(),
  eligible_consents: z.number(),
  jobs: z.array(job),
});

async function request<T>(path: string, schema: z.ZodType<T>, method = "GET") {
  const response = await fetch("/api/indexing/" + path, {
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
    method,
  });
  if (!response.ok) {
    const message =
      response.status === 503
        ? "Model yang disetujui belum aktif."
        : "Status indexing tidak dapat diproses. Coba kembali.";
    throw new Error(message);
  }
  return schema.parse(await response.json());
}

function Details({ photoId }: { photoId: string }) {
  const cache = useQueryClient();
  const key = ["face-indexing", photoId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => request("photos/" + photoId, status),
    refetchInterval: ({ state }) =>
      state.data?.jobs.some(
        (item) => item.state === "queued" || item.state === "running",
      )
        ? 3000
        : false,
  });
  const operation = useMutation({
    mutationFn: (jobId: string | null) =>
      jobId
        ? request("jobs/" + jobId + "/retry", job, "POST").then(() => undefined)
        : request("photos/" + photoId + "/jobs", z.array(job), "POST").then(
            () => undefined,
          ),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });

  if (query.isPending) return <p role="status">Memuat status indexing…</p>;
  if (query.isError)
    return (
      <div className="space-y-2">
        <p role="alert">{query.error.message}</p>
        <Button type="button" onClick={() => void query.refetch()}>
          Muat ulang
        </Button>
      </div>
    );

  const { available, eligible_consents, jobs } = query.data;
  return (
    <div className="space-y-2 text-sm">
      {!available && (
        <p role="status">
          Indexing belum aktif. Model yang disetujui belum tersedia.
        </p>
      )}
      <p>Persetujuan aktif yang ditinjau: {eligible_consents}</p>
      {!jobs.length && <p>Belum ada job indexing.</p>}
      {available && eligible_consents > 0 && (
        <Button
          type="button"
          disabled={operation.isPending}
          onClick={() => operation.mutate(null)}
        >
          Antrekan indexing
        </Button>
      )}
      {operation.isError && <p role="alert">{operation.error.message}</p>}
      {jobs.length > 0 && (
        <ul aria-label="Riwayat indexing" className="divide-y divide-border">
          {jobs.map((item) => (
            <li key={item.id} className="space-y-1 py-2">
              <p role="status">
                {states[item.state]} · {item.attempts} percobaan
              </p>
              <p className="break-words text-support">
                {item.model_id} · {item.model_version}
              </p>
              {item.failure && (
                <p>{errors[item.failure] ?? "Indexing belum selesai."}</p>
              )}
              {available && (item.retryable || item.state === "blocked") && (
                <Button
                  type="button"
                  disabled={operation.isPending}
                  onClick={() => operation.mutate(item.id)}
                >
                  Coba indexing lagi
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function IndexingStatus({ photoId }: { photoId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary
        className={textLink + " flex min-h-11 cursor-pointer items-center"}
      >
        Status indexing
      </summary>
      {open && <Details photoId={photoId} />}
    </details>
  );
}
