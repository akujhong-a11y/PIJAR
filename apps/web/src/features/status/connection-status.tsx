"use client";

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { CircleAlert, CircleCheck, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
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
  const Icon = isFetching ? RefreshCw : data ? CircleCheck : CircleAlert;
  const label = isFetching
    ? "Memeriksa koneksi…"
    : data
      ? "Backend terhubung"
      : "Backend tidak tersedia";

  return (
    <div className="space-y-5">
      <p
        className="flex items-center gap-2 border-y border-border py-4 font-bold"
        role="status"
      >
        <Icon size={20} className="text-accent-ink" aria-hidden /> {label}
      </p>
      <Button disabled={isFetching} onClick={() => void refetch()}>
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
