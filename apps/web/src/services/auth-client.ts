import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import {
  profileContract,
  safeDestination,
  type Portal,
} from "@/lib/auth-contract";

const cookieNames = new Set([
  "pijar_session",
  "pijar_flow",
  "__Host-pijar_session",
  "__Host-pijar_flow",
]);

export function pijarCookies(value: string | null): string {
  return (value ?? "")
    .split(";")
    .map((cookie) => cookie.trim())
    .filter((cookie) => cookieNames.has(cookie.split("=", 1)[0]))
    .join("; ");
}

export function fetchAuth(path: string, options: RequestInit = {}) {
  const base = (
    process.env.API_BASE_URL ?? "http://localhost:8100/api/v1"
  ).replace(/\/+$/, "");
  return fetch(`${base}/auth/${path}`, {
    ...options,
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
}

export async function googleLoginConfig() {
  try {
    const response = await fetchAuth("config");
    if (!response.ok) return null;
    return z
      .object({
        google_enabled: z.boolean(),
        web_origin: z
          .url({ protocol: /^https?$/ })
          .refine((origin) => new URL(origin).origin === origin),
      })
      .parse(await response.json());
  } catch {
    return null;
  }
}

export const accountNavigation = cache(async function accountNavigation() {
  const guest = { home: "/", showSignIn: true };
  const cookie = pijarCookies((await headers()).get("cookie"));
  if (!cookie) return guest;

  const response = await fetchAuth("navigation", { headers: { cookie } }).catch(
    () => null,
  );
  if (response?.status === 401) return guest;

  const payload = response?.ok ? await response.json().catch(() => null) : null;
  const result = z.object({ home: z.string() }).safeParse(payload);
  const path = result.success ? result.data.home : undefined;
  const home = path === "/access-denied" ? path : safeDestination(path);
  return { home: home ?? "/", showSignIn: false };
});

export async function portalProfile(portal?: Portal) {
  const requestHeaders = await headers();
  const cookie = pijarCookies(requestHeaders.get("cookie"));
  const response = await fetchAuth(portal ? `portals/${portal}` : "me", {
    headers: { cookie },
  }).catch(() => null);
  if (!response) return null;
  if (response.status === 401)
    redirect(`/login?notice=session&next=/${portal ?? "profile"}`);
  if (response.status === 403) redirect("/access-denied");
  if (!response.ok) return null;
  const result = profileContract.safeParse(await response.json());
  return result.success ? result.data : null;
}
