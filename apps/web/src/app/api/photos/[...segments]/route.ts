import type { NextRequest } from "next/server";
import { pijarCookies } from "@/services/auth-client";

type Context = { params: Promise<{ segments: string[] }> };
const id = "[a-fA-F0-9-]{36}";
const routes = {
  GET: new RegExp(
    "^((albums/" +
      id +
      "/(photos|uploads))|(photos/" +
      id +
      "/thumbnail)|(uploads/" +
      id +
      "))$",
  ),
  POST: new RegExp(
    "^((albums/" + id + "/uploads/(images|zip))|(uploads/" + id + "/retry))$",
  ),
  PATCH: new RegExp("^photos/" + id + "$"),
};
const privateHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

async function forward(request: NextRequest, context: Context) {
  const method = request.method as keyof typeof routes;
  const path = (await context.params).segments.join("/");
  if (!routes[method]?.test(path))
    return new Response(null, { status: 404, headers: privateHeaders });

  const query = new URLSearchParams();
  for (const key of ["scope", "limit", "after"]) {
    const value = request.nextUrl.searchParams.get(key);
    if (value !== null) query.set(key, value);
  }
  const headers = new Headers({
    cookie: pijarCookies(request.headers.get("cookie")),
    origin: request.headers.get("origin") ?? "",
  });
  const upload = method === "POST" && path.startsWith("albums/");
  const withBody = upload || method === "PATCH";
  if (withBody) {
    const mime = request.headers.get("content-type") ?? "";
    const length = request.headers.get("content-length");
    const maximum = upload ? 40 * 1024 * 1024 : 1024;
    if (length && (!/^\d+$/.test(length) || Number(length) > maximum))
      return new Response(null, { status: 413, headers: privateHeaders });
    if (
      upload
        ? !mime.startsWith("multipart/form-data;")
        : mime.split(";")[0] !== "application/json"
    )
      return new Response(null, { status: 415, headers: privateHeaders });
    headers.set("content-type", mime);
    if (length) headers.set("content-length", length);
  }
  if (upload) {
    headers.set(
      "idempotency-key",
      request.headers.get("idempotency-key") ?? "",
    );
  }

  const base = (
    process.env.API_BASE_URL ?? "http://localhost:8100/api/v1"
  ).replace(/\/+$/, "");
  const options: RequestInit & { duplex?: "half" } = {
    method,
    headers,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([
      request.signal,
      AbortSignal.timeout(upload ? 90_000 : 12_000),
    ]),
    ...(withBody ? { body: request.body, duplex: "half" } : {}),
  };
  const upstream = await fetch(base + "/" + path + "?" + query, options).catch(
    () => null,
  );
  if (!upstream)
    return new Response(null, { status: 503, headers: privateHeaders });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      ...privateHeaders,
      "Content-Type":
        upstream.headers.get("content-type") ?? "application/json",
    },
  });
}

export { forward as GET, forward as POST, forward as PATCH };
