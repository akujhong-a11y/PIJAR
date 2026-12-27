import { z } from "zod";

export const eventSchema = z.object({
  id: z.uuid(),
  org_id: z.uuid(),
  title: z.string(),
  slug: z.string(),
  description: z.string(),
  status: z.enum(["draft", "published", "archived"]),
});
export const albumSchema = z.object({ id: z.uuid(), title: z.string() });
export const invitationSchema = z.object({
  id: z.uuid(),
  expires_at: z.iso.datetime({ offset: true }),
  revoked_at: z.iso.datetime({ offset: true }).nullable(),
  usage_limit: z.number(),
  used_count: z.number(),
  status: z.enum(["revoked", "expired", "exhausted", "active"]),
});
export const issuedInvitationSchema = invitationSchema.extend({
  token: z.string(),
});

export function pageSchema<T>(item: z.ZodType<T>) {
  return z.object({ items: z.array(item), next: z.uuid().nullable() });
}

export type EventInfo = z.infer<typeof eventSchema>;
export type AlbumInfo = z.infer<typeof albumSchema>;
export type IssuedInvitation = z.infer<typeof issuedInvitationSchema>;

export class CatalogError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

export async function catalog<T>(
  path: string,
  schema: z.ZodType<T>,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`/api/catalog/${path}`, {
    ...options,
    cache: "no-store",
    signal: AbortSignal.timeout(16_000),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const error = z
      .object({ error: z.object({ code: z.string() }) })
      .safeParse(data);
    throw new CatalogError(
      response.status,
      error.success ? error.data.error.code : "unavailable",
    );
  }
  return schema.parse(
    response.status === 204 ? undefined : await response.json(),
  );
}

export function writeCatalog<T>(
  path: string,
  schema: z.ZodType<T>,
  method: "POST" | "PATCH" | "DELETE",
  data?: object,
) {
  return catalog(path, schema, {
    method,
    ...(data
      ? {
          body: JSON.stringify(data),
          headers: { "Content-Type": "application/json" },
        }
      : {}),
  });
}

export function catalogMessage(error: unknown) {
  if (error instanceof CatalogError) {
    if (error.code === "slug_taken")
      return "Slug sudah digunakan di organisasi ini.";
    if (error.code === "event_not_published")
      return "Terbitkan acara terlebih dahulu.";
    if (error.code === "invitation_unavailable")
      return "Undangan tidak berlaku atau jatah penggunaannya habis.";
    if (error.status === 401)
      return "Sesi telah berakhir. Masuk kembali untuk melanjutkan.";
    if (error.status === 403 || error.status === 404)
      return "Data tidak tersedia untuk akun ini.";
    if (error.status === 422 || error.status === 400)
      return "Periksa kembali kolom pada formulir.";
    if (error.status === 429)
      return "Terlalu banyak percobaan. Coba lagi nanti.";
  }
  return "Data tidak dapat diproses saat ini. Coba lagi.";
}
