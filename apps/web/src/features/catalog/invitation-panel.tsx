"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/button";
import {
  CatalogForm,
  DataProblem,
  Field,
  PageControls,
  fieldClass,
  useCursor,
} from "./catalog-controls";
import {
  catalog,
  invitationSchema,
  issuedInvitationSchema,
  pageSchema,
  writeCatalog,
  type IssuedInvitation,
} from "./catalog-http";

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
const invitationLabels = {
  revoked: "Dicabut",
  expired: "Kedaluwarsa",
  exhausted: "Jatah habis",
  active: "Aktif",
};

function InvitationShare({ invitation }: { invitation: IssuedInvitation }) {
  const [copyMessage, setCopyMessage] = useState("");
  const [qrError, setQrError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const link = `/invite#${invitation.token}`;
  const shareUrl =
    typeof window === "undefined"
      ? link
      : new URL(link, window.location.origin).href;
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    void import("qrcode")
      .then(({ toCanvas }) => toCanvas(target, shareUrl, { width: 184 }))
      .catch(() => setQrError(true));
  }, [shareUrl]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyMessage("Tautan disalin.");
    } catch {
      setCopyMessage("Salin tautan dari kolom secara manual.");
    }
  }

  return (
    <div className="grid min-w-0 gap-3 border border-border bg-paper p-4">
      <p className="text-sm font-bold">
        Simpan tautan ini sebelum menutup halaman.
      </p>
      <Field label="Tautan undangan baru">
        <input className={fieldClass} value={shareUrl} readOnly />
      </Field>
      <div>
        <Button type="button" onClick={() => void copy()}>
          Salin tautan
        </Button>
      </div>
      {copyMessage && <p role="status">{copyMessage}</p>}
      {qrError ? (
        <p role="alert">QR tidak tersedia. Gunakan tautan undangan.</p>
      ) : (
        <canvas
          ref={canvas}
          role="img"
          aria-label="QR undangan acara"
          className="max-w-full h-auto"
        />
      )}
    </div>
  );
}

export function InvitationPanel({
  eventId,
  published,
}: {
  eventId: string;
  published: boolean;
}) {
  const [issued, setIssued] = useState<IssuedInvitation | null>(null);
  const cursor = useCursor();
  const base = `events/${eventId}/invitations`;
  const path = `${base}?limit=25${cursor.query}`;
  const invitations = useQuery({
    queryKey: ["catalog", path],
    queryFn: () => catalog(path, pageSchema(invitationSchema)),
  });

  return (
    <section
      id="undangan"
      tabIndex={-1}
      aria-labelledby="invitation-title"
      className="workspace-section space-y-4 border-t border-border py-5"
    >
      <h2 id="invitation-title" className="text-xl font-extrabold">
        Undangan
      </h2>
      {published ? (
        <div className="max-w-xl">
          <CatalogForm
            submit="Buat undangan"
            success="Undangan dibuat."
            run={(values) =>
              writeCatalog(base, issuedInvitationSchema, "POST", {
                valid_hours: Number(values.get("valid_hours")),
                usage_limit: Number(values.get("usage_limit")),
              })
            }
            onSuccess={setIssued}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Berlaku selama (jam)">
                <input
                  className={fieldClass}
                  name="valid_hours"
                  type="number"
                  min={1}
                  max={168}
                  defaultValue={24}
                  required
                />
              </Field>
              <Field label="Batas penggunaan">
                <input
                  className={fieldClass}
                  name="usage_limit"
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={1}
                  required
                />
              </Field>
            </div>
          </CatalogForm>
        </div>
      ) : (
        <p className="text-support">
          Terbitkan acara sebelum membuat undangan.
        </p>
      )}
      {issued && <InvitationShare key={issued.id} invitation={issued} />}
      {invitations.isPending && <p role="status">Memuat undangan…</p>}
      {invitations.isError && (
        <DataProblem
          error={invitations.error}
          retry={() => void invitations.refetch()}
        />
      )}
      {invitations.data && (
        <>
          {invitations.data.items.length === 0 ? (
            <p className="text-support">Tidak ada undangan di halaman ini.</p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {invitations.data.items.map((invitation) => {
                return (
                  <li key={invitation.id} className="space-y-2 py-3 text-sm">
                    <p>
                      <strong>{invitationLabels[invitation.status]}</strong> ·{" "}
                      {invitation.used_count}/{invitation.usage_limit}{" "}
                      penggunaan
                    </p>
                    <p className="text-support">
                      Berlaku hingga{" "}
                      {dateFormat.format(new Date(invitation.expires_at))} WIB
                    </p>
                    {(invitation.status === "active" ||
                      invitation.status === "exhausted") && (
                      <details>
                        <summary className="flex min-h-11 cursor-pointer items-center font-bold underline">
                          Cabut undangan
                        </summary>
                        <CatalogForm
                          submit="Cabut undangan ini"
                          success="Undangan dicabut."
                          run={() =>
                            writeCatalog(
                              `${base}/${invitation.id}`,
                              z.undefined(),
                              "DELETE",
                            )
                          }
                          onSuccess={() => {
                            if (issued?.id === invitation.id) setIssued(null);
                          }}
                        >
                          <p>
                            Akses peserta dari undangan ini juga akan berakhir.
                          </p>
                        </CatalogForm>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <PageControls cursor={cursor} next={invitations.data.next} />
        </>
      )}
    </section>
  );
}
