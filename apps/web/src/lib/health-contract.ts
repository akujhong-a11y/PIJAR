import { z } from "zod";

export const apiHealth = z.object({ status: z.literal("ok") });
export const webHealth = z.object({
  status: z.enum(["connected", "unavailable"]),
});
