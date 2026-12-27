import type { NextRequest } from "next/server";
import { pijarCookies } from "@/services/auth-client";

type Context = { params: Promise<{ segments: string[] }> };
const id = "[a-fA-F0-9-]{36}";
const routes = {
  GET: new RegExp("^photos/" + id + "(/consents)?$"),
  POST: new RegExp(
    "^((photos/" +
      id +
      "/(jobs|consents))|(jobs/" +
      id +
      "/retry)|(consents/" +
      id +
      "/approve))$",
  ),
  DELETE: new RegExp("^consents/" + id + "$"),
};
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};
const BODY_LIMIT = 2048;

async function smallBody(request: NextRequest) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let received = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return text + decoder.decode();
      received += chunk.value.byteLength;
      if (received > BODY_LIMIT) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

async function forward(request: NextRequest, context: Context) {
  const method = request.method as keyof typeof routes;
  const path = (await context.params).segments.join("/");
  if (!routes[method]?.test(path))
    return new Response(null, { status: 404, headers });

  const needsBody =
    method === "POST" &&
    path.startsWith("photos/") &&
    path.endsWith("/consents");
  let body: string | undefined;
  if (needsBody) {
    if (
      request.headers.get("Content-Type")?.split(";", 1)[0] !==
      "application/json"
    )
      return new Response(null, { status: 415, headers });
    const input = await smallBody(request).catch(() => null);
    if (input === null) return new Response(null, { status: 413, headers });
    body = input;
  }

  const query =
    request.nextUrl.searchParams.get("managed") === "true"
      ? "?managed=true"
      : "";
  const base = (
    process.env.API_BASE_URL ?? "http://localhost:8100/api/v1"
  ).replace(/\/+$/, "");
  const upstream = await fetch(base + "/indexing/" + path + query, {
    method,
    body,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
    headers: {
      cookie: pijarCookies(request.headers.get("cookie")),
      origin: request.headers.get("origin") ?? "",
      ...(needsBody ? { "Content-Type": "application/json" } : {}),
    },
  }).catch(() => null);
  if (!upstream) return new Response(null, { status: 503, headers });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

export { forward as GET, forward as POST, forward as DELETE };
