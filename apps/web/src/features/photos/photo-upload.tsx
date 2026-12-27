"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Alert } from "@/components/feedback";
import { choiceClass } from "@/components/input";
import { Field, fieldClass } from "@/features/catalog/catalog-controls";
import { DriveAlbum } from "@/features/drive/drive-album";
import {
  batchSchema,
  photoMessage,
  photoRequest,
  type Batch,
} from "./photo-http";

const MiB = 1024 * 1024;
type Source = "images" | "zip" | "drive";

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const unit = bytes < MiB ? "KiB" : "MiB";
  return `${(bytes / (unit === "KiB" ? 1024 : MiB)).toLocaleString("id-ID", { maximumFractionDigits: 2 })} ${unit}`;
}

export function PhotoUpload({
  albumId,
  onSuccess,
}: {
  albumId: string;
  onSuccess: (batch: Batch) => void;
}) {
  const [source, setSource] = useState<Source>("images");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [selection, setSelection] = useState({ count: 0, bytes: 0 });
  const limitsId = useId();
  const key = useRef<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || source === "drive") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const files = data.getAll("files") as File[];
    const zip = source === "zip";
    if (
      !files.length ||
      files.length > (zip ? 1 : 10) ||
      files.some(
        (file) => file.size === 0 || file.size > (zip ? 32 : 10) * MiB,
      ) ||
      files.reduce((total, file) => total + file.size, 0) >= 40 * MiB
    ) {
      setMessage("Periksa jumlah file dan ukuran unggahan.");
      return;
    }
    key.current ??= crypto.randomUUID();
    setMessage("");
    setPending(true);
    try {
      const batch = await photoRequest(
        "albums/" + albumId + "/uploads/" + source,
        batchSchema,
        {
          method: "POST",
          headers: { "Idempotency-Key": key.current },
          body: data,
        },
      );
      form.reset();
      setSelection({ count: 0, bytes: 0 });
      key.current = null;
      onSuccess(batch);
    } catch (error) {
      setMessage(photoMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="max-w-lg space-y-3">
        <Field label="Jenis unggahan">
          <select
            value={source}
            disabled={pending}
            onChange={(event) => {
              const next = event.target.value;
              if (next === "images" || next === "zip" || next === "drive") {
                setSource(next);
                setSelection({ count: 0, bytes: 0 });
                setMessage("");
                key.current = null;
              }
            }}
            className={fieldClass}
          >
            <option value="images">Foto JPEG atau PNG</option>
            <option value="zip">Arsip ZIP</option>
            <option value="drive">Import melalui link Google Drive</option>
          </select>
        </Field>
        <p className="text-sm text-support">
          Pilih foto langsung, satu arsip ZIP, atau sumber Google Drive. Foto
          tetap privat sampai Anda membagikannya.
        </p>
      </div>
      {source === "drive" ? (
        <DriveAlbum albumId={albumId} />
      ) : (
        <form
          aria-label="Unggah foto album"
          aria-busy={pending}
          className="max-w-xl space-y-3 border border-border bg-paper p-3 sm:p-4"
          onSubmit={(event) => void submit(event)}
          onChange={() => {
            key.current = null;
          }}
        >
          <fieldset disabled={pending} className="space-y-3">
            <Field label={source === "zip" ? "File ZIP" : "File foto"}>
              <input
                key={source}
                name="files"
                type="file"
                accept={
                  source === "zip"
                    ? ".zip,application/zip"
                    : ".jpg,.jpeg,.png,image/jpeg,image/png"
                }
                multiple={source === "images"}
                required
                aria-describedby={limitsId}
                onChange={(event) => {
                  const files = Array.from(event.currentTarget.files ?? []);
                  setSelection({
                    count: files.length,
                    bytes: files.reduce((total, file) => total + file.size, 0),
                  });
                }}
                className={fieldClass + " max-w-full"}
              />
            </Field>
            <p id={limitsId} className="text-sm text-support">
              {source === "zip"
                ? "ZIP maksimum 32 MiB, berisi paling banyak 50 entri JPEG/PNG dan folder."
                : "Maksimum 10 foto per unggahan, 10 MiB per foto, dan kurang dari 40 MiB total."}
            </p>
            {selection.count > 0 && (
              <p
                className="border-b border-border pb-2 text-sm font-bold"
                role="status"
              >
                {selection.count} file dipilih · {fileSize(selection.bytes)}
              </p>
            )}
            <label className="flex min-h-11 items-start gap-2 py-2 text-sm">
              <input
                className={`mt-1 ${choiceClass}`}
                type="checkbox"
                name="attest"
                value="true"
                required
              />
              Saya memiliki izin untuk mengunggah dan memproses foto ini.
            </label>
            <label className="flex min-h-11 items-start gap-2 py-2 text-sm">
              <input
                className={`mt-1 ${choiceClass}`}
                type="checkbox"
                name="participant_visible"
                value="true"
              />
              Izinkan peserta dengan akses aktif ke acara terbit melihat
              pratinjau foto ini.
            </label>
            <Button type="submit" disabled={pending} aria-busy={pending}>
              {pending ? "Mengirim file…" : "Unggah foto"}
            </Button>
          </fieldset>
          {pending && (
            <p role="status" className="text-sm">
              Menunggu konfirmasi penerimaan dari server.
            </p>
          )}
          {message && (
            <Alert role="alert" tone="danger">
              {message}
            </Alert>
          )}
        </form>
      )}
    </div>
  );
}
