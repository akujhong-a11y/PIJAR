import { z } from "zod";
import { apiHealth } from "@/lib/health-contract";

const apiBaseUrl = z
  .url({ protocol: /^https?$/ })
  .transform((value) => value.replace(/\/+$/, ""));

export async function checkApiHealth(): Promise<boolean> {
  try {
    const baseUrl = apiBaseUrl.parse(
      process.env.API_BASE_URL ?? "http://localhost:8100/api/v1",
    );
    const response = await fetch(`${baseUrl}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(7_000),
    });
    return response.ok && apiHealth.safeParse(await response.json()).success;
  } catch {
    return false;
  }
}
