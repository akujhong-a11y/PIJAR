"use client";

import { ImageOff } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/button";

const skeleton = "rounded-sm bg-border motion-safe:animate-pulse";

export function DrivePreviewSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-hidden="true">
      {[0, 1, 2, 3].map((item) => (
        <div className="space-y-2" key={item}>
          <div className={`aspect-[4/3] ${skeleton}`} />
          <div className={`h-3 w-2/3 ${skeleton}`} />
        </div>
      ))}
    </div>
  );
}

function PreviewImage({
  src,
  name,
  enlarged = false,
  onReady,
}: {
  src: string;
  name: string;
  enlarged?: boolean;
  onReady?: () => void;
}) {
  const [state, setState] = useState<"loading" | "ready" | "missing">(
    "loading",
  );
  return (
    <div
      className={
        enlarged
          ? "relative min-h-36 bg-primary"
          : "relative aspect-[4/3] bg-paper"
      }
      aria-busy={state === "loading"}
    >
      {state === "loading" && (
        <span className={`absolute inset-0 ${skeleton}`} aria-hidden="true" />
      )}
      {state === "missing" ? (
        <div
          className={`absolute inset-0 grid place-content-center gap-1 p-1 text-center text-xs ${enlarged ? "text-white" : "text-support"}`}
        >
          <ImageOff className="mx-auto size-5" aria-hidden="true" />
          <span>Pratinjau tidak tersedia</span>
        </div>
      ) : (
        // Session-bound images must be requested directly by the browser.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={enlarged ? name : ""}
          loading={enlarged ? "eager" : "lazy"}
          decoding="async"
          className={`${enlarged ? "mx-auto block max-h-[65dvh] w-full object-contain" : "absolute inset-0 size-full object-cover"} ${state === "loading" ? "opacity-0" : ""}`}
          onLoad={() => {
            setState("ready");
            onReady?.();
          }}
          onError={() => setState("missing")}
        />
      )}
    </div>
  );
}

export function DrivePreviewImage({
  src,
  name,
}: {
  src: string;
  name: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative min-w-0 overflow-hidden rounded-sm border border-border">
      <PreviewImage src={src} name={name} onReady={() => setReady(true)} />
      {ready && (
        <button
          aria-label={`Perbesar ${name}`}
          type="button"
          className="absolute inset-0 cursor-zoom-in focus-visible:outline focus-visible:-outline-offset-2"
          onClick={() => {
            dialog.current?.showModal();
            setOpen(true);
          }}
        />
      )}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        className="m-auto max-h-[90dvh] w-[calc(100%_-_1.5rem)] max-w-[44rem] rounded-sm border border-border bg-paper text-primary backdrop:bg-black/70"
      >
        <div className="flex items-center justify-between gap-3 p-3">
          <h3
            className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]"
            id={titleId}
          >
            {name}
          </h3>
          <Button onClick={() => dialog.current?.close()}>Tutup</Button>
        </div>
        {open && <PreviewImage src={src} name={name} enlarged />}
      </dialog>
    </div>
  );
}
