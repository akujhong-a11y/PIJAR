import type { NextRequest } from "next/server";
import { pijarCookies } from "@/services/auth-client";

type Context = { params: Promise<{ segments: string[] }> };
const key = "[a-fA-F0-9-]{36}";
const routes = {
  GET: new RegExp(`^(events|events/${key}(?:/(albums|invitations))?)$`),
  POST: new RegExp(
    `^(events|events/${key}/(albums|invitations)|invitations/redeem)$`,
  ),
  PATCH: new RegExp(`^(events|albums)/${key}$`),
  DELETE: new RegExp(`^(events/${key}(/invitations/${key})?|albums/${key})$`),
};
const privateHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

async function forward(request: NextRequest, context: Context) {
  const method = request.method as keyof typeof routes;
  const path = (await context.params).segments.join("/");
  if (!routes[method]?.test(path)) return new Response(null, { status: 404 });

  const input = request.nextUrl.searchParams;
  const query = new URLSearchParams();
  for (const name of ["scope", "org_id", "album_id", "after", "limit"]) {
    const value = input.get(name);
    if (value !== null) query.set(name, value);
  }

  let body: string | undefined;
  if (method === "POST" || method === "PATCH") {
    if (
      request.headers.get("content-type")?.split(";", 1)[0] !==
      "application/json"
    ) {
      return new Response(null, { status: 415 });
    }
    if (Number(request.headers.get("content-length")) > 8192) {
      return new Response(null, { status: 413 });
    }
    body = await request.text();
    if (Buffer.byteLength(body, "utf8") > 8192)
      return new Response(null, { status: 413 });
  }

  const base = (
    process.env.API_BASE_URL ?? "http://localhost:8100/api/v1"
  ).replace(/\/+$/, "");
  const upstream = await fetch(`${base}/${path}?${query}`, {
    method,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
    body,
    headers: {
      cookie: pijarCookies(request.headers.get("cookie")),
      origin: request.headers.get("origin") ?? "",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
  }).catch(() => null);
  if (!upstream)
    return new Response(null, { status: 503, headers: privateHeaders });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { ...privateHeaders, "Content-Type": "application/json" },
  });
}

export { forward as GET, forward as POST, forward as PATCH, forward as DELETE };
