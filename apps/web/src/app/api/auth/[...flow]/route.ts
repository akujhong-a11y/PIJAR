import type { NextRequest } from "next/server";
import {
  fetchAuth,
  googleLoginConfig,
  pijarCookies,
} from "@/services/auth-client";
import { safeDestination } from "@/lib/auth-contract";

type Context = { params: Promise<{ flow: string[] }> };

const browserHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

function localRedirect(location: string, upstream?: Response) {
  const result = new Response(null, {
    status: 303,
    headers: { ...browserHeaders, Location: location },
  });
  for (const cookie of upstream?.headers.getSetCookie() ?? [])
    result.headers.append("Set-Cookie", cookie);
  return result;
}

function safeGoogleLocation(location: string | null): string | null {
  if (!location) return null;
  try {
    const target = new URL(location);
    return target.origin === "https://accounts.google.com" &&
      target.pathname === "/o/oauth2/v2/auth" &&
      !target.username &&
      !target.password
      ? target.href
      : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest, context: Context) {
  const path = (await context.params).flow.join("/");
  if (path !== "google" && path !== "google/callback")
    return new Response(null, { status: 404 });
  const input = request.nextUrl.searchParams;
  const query = new URLSearchParams();
  if (path === "google") {
    const next = safeDestination(input.get("next") ?? undefined);
    const config = await googleLoginConfig();
    if (!config?.google_enabled)
      return localRedirect("/login?error=unavailable");
    const login = new URL("/login", config.web_origin);
    if (request.headers.get("host") !== login.host) {
      if (next) login.searchParams.set("next", next);
      return localRedirect(login.href);
    }
    if (next) query.set("next", next);
  } else
    for (const key of ["state", "code", "error"]) {
      const value = input.get(key);
      if (value) query.set(key, value);
    }
  const upstream = await fetchAuth(`${path}?${query}`, {
    headers: { cookie: pijarCookies(request.headers.get("cookie")) },
  }).catch(() => null);
  if (!upstream || upstream.status !== 303) {
    return localRedirect(
      upstream?.status === 429
        ? "/login?error=rate"
        : "/login?error=unavailable",
    );
  }
  const received = upstream.headers.get("location");
  if (path === "google")
    return localRedirect(
      safeGoogleLocation(received) ?? "/login?error=unavailable",
      upstream,
    );
  if (received === "/login?error=google" || received === "/login?error=restart")
    return localRedirect(received, upstream);
  return localRedirect(
    safeDestination(received ?? undefined) ?? "/access-denied",
    upstream,
  );
}

export async function POST(request: NextRequest, context: Context) {
  const path = (await context.params).flow.join("/");
  if (path !== "logout" && path !== "sessions/revoke")
    return new Response(null, { status: 404 });
  const upstream = await fetchAuth(path, {
    method: "POST",
    headers: {
      cookie: pijarCookies(request.headers.get("cookie")),
      origin: request.headers.get("origin") ?? "",
    },
  }).catch(() => null);
  if (upstream?.status === 204)
    return localRedirect("/login?notice=logout", upstream);
  if (upstream?.status === 401) return localRedirect("/login?notice=session");
  if (upstream?.status === 403)
    return new Response("Permintaan ditolak", {
      status: 403,
      headers: browserHeaders,
    });
  return localRedirect(
    upstream?.status === 429 ? "/login?error=rate" : "/login?error=unavailable",
  );
}
