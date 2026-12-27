"use client";

import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/button";
import { catalogMessage } from "./catalog-http";
import { textLink } from "./catalog-style";

export const fieldClass =
  "block w-full min-w-0 rounded-sm border border-support bg-surface px-3 py-2 text-primary";
export { textLink } from "./catalog-style";

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function DataProblem({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  return (
    <div className="space-y-2 border-y border-border py-4">
      <p role="alert">{catalogMessage(error)}</p>
      {retry && (
        <Button type="button" onClick={retry}>
          Coba lagi
        </Button>
      )}
      {error instanceof Error && "status" in error && error.status === 401 && (
        <Link href="/login" className={textLink}>
          Masuk kembali
        </Link>
      )}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-bold">
      {label}
      {children}
    </label>
  );
}

export function CatalogForm<T>({
  children,
  submit,
  success,
  run,
  onSuccess,
}: {
  children?: ReactNode;
  submit: string;
  success: string;
  run: (values: FormData) => Promise<T>;
  onSuccess?: (result: T) => void;
}) {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: run,
    onSuccess: async (result) => {
      await queries.invalidateQueries({ queryKey: ["catalog"] });
      onSuccess?.(result);
    },
  });
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mutation.isPending) mutation.mutate(new FormData(event.currentTarget));
  }
  return (
    <form
      onSubmit={handleSubmit}
      className="grid min-w-0 gap-3"
      aria-busy={mutation.isPending}
    >
      {children}
      <div>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Memprosesâ€¦" : submit}
        </Button>
      </div>
      {mutation.isSuccess && (
        <p role="status" className="text-sm font-bold">
          {success}
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="text-sm font-bold">
          {catalogMessage(mutation.error)}
        </p>
      )}
    </form>
  );
}

export function useCursor() {
  const [history, setHistory] = useState<string[]>([]);
  const after = history.at(-1);
  return {
    after,
    query: after ? `&after=${encodeURIComponent(after)}` : "",
    back: () => setHistory((previous) => previous.slice(0, -1)),
    more: (next: string) => setHistory((previous) => [...previous, next]),
  };
}

export function PageControls({
  cursor,
  next,
  disabled = false,
}: {
  cursor: ReturnType<typeof useCursor>;
  next: string | null;
  disabled?: boolean;
}) {
  if (!cursor.after && !next) return null;
  return (
    <nav aria-label="Halaman daftar" className="flex flex-wrap gap-2 pt-3">
      {cursor.after && (
        <Button type="button" disabled={disabled} onClick={cursor.back}>
          Sebelumnya
        </Button>
      )}
      {next && (
        <Button
          type="button"
          disabled={disabled}
          onClick={() => cursor.more(next)}
        >
          Berikutnya
        </Button>
      )}
    </nav>
  );
}
