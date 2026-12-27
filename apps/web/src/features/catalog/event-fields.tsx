"use client";

import type { EventInfo } from "./catalog-http";
import { Field, fieldClass } from "./catalog-controls";

export const eventLabels: Record<EventInfo["status"], string> = {
  draft: "Draf",
  published: "Terbit",
  archived: "Arsip",
};

export function eventFields(form: FormData) {
  return {
    title: String(form.get("title") ?? "").trim(),
    slug: String(form.get("slug") ?? "").trim(),
    description: String(form.get("description") ?? "").trim(),
  };
}

export function EventFields({ event }: { event?: EventInfo }) {
  return (
    <>
      <Field label="Judul acara">
        <input
          className={fieldClass}
          name="title"
          required
          maxLength={160}
          defaultValue={event?.title}
        />
      </Field>
      <Field label="Slug acara">
        <input
          className={fieldClass}
          name="slug"
          required
          maxLength={64}
          autoCapitalize="none"
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          defaultValue={event?.slug}
          aria-describedby="slug-format"
        />
      </Field>
      <p id="slug-format" className="text-sm text-support">
        Gunakan huruf kecil, angka, atau tanda hubung. Slug unik dalam
        organisasi.
      </p>
      <Field label="Deskripsi">
        <textarea
          className={fieldClass}
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={event?.description}
        />
      </Field>
      {event && (
        <Field label="Status acara">
          <select
            className={fieldClass}
            name="status"
            defaultValue={event.status}
          >
            {Object.entries(eventLabels).map(([status, label]) => (
              <option key={status} value={status}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      )}
    </>
  );
}
