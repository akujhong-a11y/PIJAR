import type { NextRequest } from "next/server";
import { pijarCookies } from "@/services/auth-client";

type Context = { params: Promise<{ segments: string[] }> };
const id = "[0-9a-fA-F-]{36}";
const callback = "oauth/callback";
const routes = {
  GET: new RegExp(
    `^(oauth/callback|albums/${id}/(connection|imports)|imports/${id}(/items/${id}/thumbnail)?)$`,
  ),
  POST: new RegExp(
    `^(albums/${id}/(connect|picker|preview)|imports/${id}(/retry)?)$`,
  ),
  DELETE: new RegExp(`^albums/${id}/connection$`),
};
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};
const returnPath =
  /^\/admin\/import\/drive(?:\?drive=restart|\?event=[0-9a-f-]{36}&album=[0-9a-f-]{36}&drive=(connected|error))$/;

async function readJson(request: NextRequest) {
  const input = request.body?.getReader();
  if (!input) return "";
  const decoder = new TextDecoder();
  let total = 0;
  let body = "";
  try {
    for (;;) {
      const { value, done } = await input.read();
      if (done) return body + decoder.decode();
      total += value.byteLength;
      if (total > 8192) {
        await input.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    input.releaseLock();
  }
}

async function forward(request: NextRequest, context: Context) {
  const method = request.method as keyof typeof routes;
  const path = (await context.params).segments.join("/");
  if (!routes[method]?.test(path))
    return new Response(null, { status: 404, headers });
  const needsBody =
    method === "POST" &&
    (path.endsWith("/preview") || new RegExp(`^imports/${id}$`).test(path));
  let body: string | undefined;
  if (needsBody) {
    if (
      request.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return new Response(null, { status: 415, headers });
    const input = await readJson(request).catch(() => null);
    if (input === null) return new Response(null, { status: 413, headers });
    body = input;
  }
  const query = new URLSearchParams();
  const allowed = path === callback ? ["state", "code", "error"] : ["after"];
  for (const name of allowed) {
    const value = request.nextUrl.searchParams.get(name);
    if (value && value.length < 4097) query.set(name, value);
  }
  const base = (
    process.env.API_BASE_URL ?? "http://localhost:8100/api/v1"
  ).replace(/\/+$/, "");
  const upstream = await fetch(`${base}/drive/${path}?${query}`, {
    method,
    body,
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(24000)]),
    headers: {
      cookie: pijarCookies(request.headers.get("cookie")),
      origin: request.headers.get("origin") ?? "",
      ...(needsBody ? { "Content-Type": "application/json" } : {}),
    },
  }).catch(() => null);
  if (path === callback) {
    const location = upstream?.headers.get("location") ?? "";
    return new Response(null, {
      status: 303,
      headers: {
        ...headers,
        Location:
          upstream?.status === 303 && returnPath.test(location)
            ? location
            : "/admin/import/drive?drive=restart",
      },
    });
  }
  if (!upstream || (upstream.status >= 300 && upstream.status < 400))
    return new Response(null, { status: 503, headers });
  if (path.endsWith("/thumbnail") && upstream.ok) {
    if (upstream.headers.get("content-type") !== "image/jpeg") {
      await upstream.body?.cancel();
      return new Response(null, { status: 502, headers });
    }
    return new Response(upstream.body, {
      headers: {
        ...headers,
        "Content-Type": "image/jpeg",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

export { forward as GET, forward as POST, forward as DELETE };
