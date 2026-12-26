"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";

export function GoogleButton({
  endpoint,
  destination,
}: {
  endpoint?: string;
  destination: string;
}) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <form
      action={endpoint ?? "/api/auth/google"}
      method="get"
      onSubmit={() => setPending(true)}
    >
      <input name="next" value={destination} type="hidden" />
      <Button type="submit" disabled={!endpoint || pending} aria-busy={pending}>
        {pending ? "Menghubungkan ke Google…" : "Lanjutkan dengan Google"}
        <ArrowUpRight size={16} aria-hidden />
      </Button>
      {pending && (
        <p role="status" className="sr-only">
          Menghubungkan ke Google.
        </p>
      )}
    </form>
  );
}
