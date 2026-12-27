"use client";

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/button";
import { Alert } from "@/components/feedback";
import { webHealth } from "@/lib/health-contract";

async function loadStatus(signal: AbortSignal): Promise<boolean> {
  const response = await fetch("/api/status", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
    cache: "no-store",
  });
  return (
    response.ok && webHealth.parse(await response.json()).status === "connected"
  );
}

function StatusResult() {
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["service-status"],
    queryFn: ({ signal }) => loadStatus(signal),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const label = isFetching
    ? "Memeriksa koneksi…"
    : data
      ? "Backend terhubung"
      : "Backend tidak tersedia";

  return (
    <div className="space-y-5">
      <Alert
        className="font-bold"
        role="status"
        tone={isFetching ? "neutral" : data ? "success" : "danger"}
      >
        {label}
      </Alert>
      {!isFetching && !data && (
        <p className="text-sm text-support">
          Layanan belum merespons. Coba periksa ulang sebelum masuk atau membuka
          album.
        </p>
      )}
      <Button
        variant="secondary"
        disabled={isFetching}
        aria-busy={isFetching}
        onClick={() => void refetch()}
      >
        Periksa ulang
      </Button>
    </div>
  );
}

export function ConnectionStatus() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <StatusResult />
    </QueryClientProvider>
  );
}
