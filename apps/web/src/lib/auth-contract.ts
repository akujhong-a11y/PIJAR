import { z } from "zod";

export const portals = ["client", "admin", "superadmin"] as const;
export type Portal = (typeof portals)[number];

export const profileContract = z.object({
  id: z.uuid(),
  email: z.string(),
  display_name: z.string(),
  role: z.enum(["CLIENT", "SUPERADMIN"]),
  expires_at: z.iso.datetime({ offset: true }),
  permissions: z.array(z.string()).default([]),
  portals: z.array(z.enum(portals)),
  organizations: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      slug: z.string(),
      role: z.enum(["CLIENT", "ADMIN"]),
    }),
  ),
});

export type Profile = z.infer<typeof profileContract>;

const returnPaths = ["/profile", "/client", "/admin", "/superadmin", "/invite"];

export function safeDestination(
  value: string | string[] | undefined,
): string | undefined {
  return typeof value === "string" && returnPaths.includes(value)
    ? value
    : undefined;
}
