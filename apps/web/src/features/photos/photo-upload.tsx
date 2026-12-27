"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Field, fieldClass } from "@/features/catalog/catalog-controls";
import {
  batchSchema,
  photoMessage,
  photoRequest,
  type Batch,
} from "./photo-http";

const MiB = 1024 * 1024;

export function PhotoUpload({
  albumId,
  onSuccess,
}: {
  albumId: string;
  onSuccess: (batch: Batch) => void;
}) {
  const [source, setSource] = useState("images");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const key = useRef<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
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
      key.current = null;
      onSuccess(batch);
    } catch (error) {
      setMessage(photoMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      aria-label="Unggah foto album"
      aria-busy={pending}
      className="max-w-lg space-y-3"
      onSubmit={(event) => void submit(event)}
      onChange={() => {
        key.current = null;
      }}
    >
      <fieldset disabled={pending} className="space-y-3">
        <Field label="Jenis unggahan">
          <select
            value={source}
            onChange={(event) => setSource(event.target.value)}
            className={fieldClass}
          >
            <option value="images">Foto JPEG atau PNG</option>
            <option value="zip">Arsip ZIP</option>
          </select>
        </Field>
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
            className={fieldClass + " max-w-full"}
          />
        </Field>
        <p className="text-sm text-support">
          {source === "zip"
            ? "ZIP maksimum 32 MiB, berisi paling banyak 50 entri JPEG/PNG dan folder."
            : "Maksimum 10 foto per unggahan, 10 MiB per foto, dan kurang dari 40 MiB total."}
        </p>
        <label className="flex items-start gap-2 text-sm">
          <input
            className="mt-1"
            type="checkbox"
            name="attest"
            value="true"
            required
          />
          Saya memiliki izin untuk mengunggah dan memproses foto ini.
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            className="mt-1"
            type="checkbox"
            name="participant_visible"
            value="true"
          />
          Izinkan peserta dengan akses aktif ke acara terbit melihat pratinjau
          foto ini.
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Mengirim file…" : "Unggah foto"}
        </Button>
      </fieldset>
      {pending && (
        <p role="status" className="text-sm">
          Menunggu konfirmasi penerimaan dari server.
        </p>
      )}
      {message && (
        <p role="alert" className="text-sm">
          {message}
        </p>
      )}
    </form>
  );
}
