"use client";

import { X } from "lucide-react";
import { useId, useRef } from "react";
import { Button, IconButton } from "@/components/button";
import { Dialog } from "@/components/dialog";
import {
  Alert,
  Badge,
  LoadingState,
  ProgressBar,
  Skeleton,
} from "@/components/feedback";
import { Field, Input, choiceClass, controlClass } from "@/components/input";

const palette = [
  { name: "Ivory", style: "bg-canvas text-primary" },
  { name: "White", style: "bg-surface text-primary" },
  { name: "Stone", style: "bg-border text-primary" },
  { name: "Charcoal", style: "bg-primary text-canvas" },
  { name: "Bronze", style: "bg-accent text-white" },
];

export function Preview() {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <div className="shell space-y-8 py-8 sm:py-12">
      <header className="max-w-2xl space-y-3">
        <h1 className="font-display text-page tracking-tight">
          Sistem desain PIJAR
        </h1>
        <p className="text-support">
          Pratinjau development dengan data sintetis. Kontrol di halaman ini
          tidak menyimpan atau mengirim data.
        </p>
      </header>
      <ul
        aria-label="Palet warna"
        className="grid grid-cols-2 gap-2 sm:grid-cols-5"
      >
        {palette.map(({ name, style }) => (
          <li
            key={name}
            className={`flex min-h-18 items-end border border-border p-3 text-sm font-bold ${style}`}
          >
            {name}
          </li>
        ))}
      </ul>
      <div className="grid gap-8 border-t border-border pt-6 md:grid-cols-2">
        <section
          aria-labelledby="preview-controls"
          className="min-w-0 space-y-4"
        >
          <h2 id="preview-controls" className="text-xl font-extrabold">
            Kontrol
          </h2>
          <Input
            label="Nama album"
            defaultValue="Contoh album"
            hint="Contoh label dengan keterangan yang terkait."
          />
          <Field label="Sumber foto">
            <select className={controlClass} defaultValue="foto">
              <option value="foto">JPEG dan PNG</option>
              <option value="zip">ZIP</option>
            </select>
          </Field>
          <Field label="Catatan">
            <textarea className={controlClass} rows={2} />
          </Field>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className={choiceClass} /> Tandai pilihan
            contoh
          </label>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => dialog.current?.showModal()}>
              Buka dialog contoh
            </Button>
            <Button variant="secondary" disabled>
              Belum tersedia
            </Button>
          </div>
        </section>
        <section aria-labelledby="preview-status" className="min-w-0 space-y-4">
          <h2 id="preview-status" className="text-xl font-extrabold">
            Umpan balik
          </h2>
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">Siap</Badge>
            <Badge tone="warning">Perlu ditinjau</Badge>
          </div>
          <Alert tone="success">Unggahan contoh selesai diproses.</Alert>
          <Alert tone="warning">
            Hubungkan Google Drive untuk akses terbatas.
          </Alert>
          <Alert tone="danger">
            Contoh penolakan saat jenis file tidak didukung.
          </Alert>
          <ProgressBar aria-label="Contoh progres" max={4} value={2} />
          <LoadingState>Contoh status memuat</LoadingState>
          <Skeleton className="h-4 w-2/3" />
        </section>
      </div>
      <Dialog ref={dialog} aria-labelledby={titleId} className="max-w-md p-5">
        <header className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-extrabold">
            Dialog contoh
          </h2>
          <IconButton label="Tutup" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden />
          </IconButton>
        </header>
        <p className="mt-2 text-support">
          Tekan Escape atau gunakan tombol Tutup.
        </p>
      </Dialog>
    </div>
  );
}
