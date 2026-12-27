"use client";

import { ChevronLeft, ChevronRight, ImageOff, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Button, IconButton } from "@/components/button";
import { Dialog } from "@/components/dialog";
import { LoadingState } from "@/components/feedback";
import type { Photo } from "@/features/photos/photo-http";

export const participantThumbnail = (id: string) =>
  `/api/photos/photos/${id}/thumbnail?scope=participant`;

function ViewerImage({ photo, label }: { photo: Photo; label: string }) {
  const [image, setImage] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let localUrl: string | undefined;
    void (async () => {
      try {
        const response = await fetch(participantThumbnail(photo.id), {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(12_000),
          ]),
        });
        if (
          !response.ok ||
          response.headers.get("content-type") !== "image/jpeg"
        )
          throw new Error("unavailable");
        const content = await response.blob();
        if (controller.signal.aborted) return;
        localUrl = URL.createObjectURL(content);
        setImage(localUrl);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    })();
    return () => {
      controller.abort();
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [photo.id]);

  return (
    <div className="grid h-[min(56dvh,38rem)] place-items-center bg-primary">
      {failed ? (
        <div className="space-y-2 p-4 text-center text-white" role="status">
          <ImageOff className="mx-auto" size={24} aria-hidden />
          <p>Pratinjau tidak tersedia. Akses mungkin telah berubah.</p>
        </div>
      ) : image ? (
        // The session-bound thumbnail is held only while the viewer is open.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={label}
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full min-h-0 w-full object-contain"
        />
      ) : (
        <div className="rounded-sm bg-paper px-3 py-2">
          <LoadingState>Memuat foto…</LoadingState>
        </div>
      )}
    </div>
  );
}

export function ClientPhotoViewer({
  dialog,
  photos,
  index,
  setIndex,
  close,
  download,
  pending,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  photos: Photo[];
  index: number | null;
  setIndex: (index: number) => void;
  close: () => void;
  download: (id: string) => void;
  pending: boolean;
}) {
  const title = useId();
  const touch = useRef<{ x: number; y: number } | null>(null);
  const photo = index === null ? null : photos[index];
  function step(by: number) {
    if (index !== null)
      setIndex(Math.max(0, Math.min(photos.length - 1, index + by)));
  }
  return (
    <Dialog
      ref={dialog}
      aria-labelledby={title}
      onClose={close}
      className="w-[calc(100%-1rem)] max-w-4xl"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          step(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className="flex items-center justify-between gap-2 p-3">
        <h3 id={title} aria-live="polite" className="text-sm font-bold">
          {index === null
            ? "Pratinjau foto"
            : `Foto ${index + 1} dari ${photos.length}`}
        </h3>
        <IconButton
          label="Tutup pratinjau"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} aria-hidden />
        </IconButton>
      </div>
      {photo && (
        <div
          className="touch-pan-y"
          onPointerDown={(event) => {
            if (event.pointerType === "touch")
              touch.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerCancel={() => {
            touch.current = null;
          }}
          onPointerUp={(event) => {
            const start = touch.current;
            touch.current = null;
            if (!start) return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy))
              step(dx < 0 ? 1 : -1);
          }}
        >
          <ViewerImage
            key={photo.id}
            photo={photo}
            label={`Pratinjau foto ${(index ?? 0) + 1}`}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex gap-2">
          <IconButton
            label="Foto sebelumnya"
            onClick={() => step(-1)}
            disabled={index === null || index === 0}
          >
            <ChevronLeft size={20} aria-hidden />
          </IconButton>
          <IconButton
            label="Foto berikutnya"
            onClick={() => step(1)}
            disabled={index === null || index === photos.length - 1}
          >
            <ChevronRight size={20} aria-hidden />
          </IconButton>
        </div>
        {photo?.can_download && (
          <Button
            type="button"
            disabled={pending}
            onClick={() => download(photo.id)}
          >
            Unduh foto asli
          </Button>
        )}
      </div>
    </Dialog>
  );
}
