"use client";

import { ArrowUpRight, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";

export function GoogleButton({
  endpoint,
  destination,
  describedBy,
}: {
  endpoint?: string;
  destination?: string;
  describedBy?: string;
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
      {destination && <input name="next" value={destination} type="hidden" />}
      <Button
        type="submit"
        className="google-action min-h-12 w-full sm:w-auto"
        disabled={!endpoint || pending}
        aria-busy={pending}
        aria-describedby={describedBy}
      >
        {pending ? (
          <>
            <LoaderCircle
              size={17}
              aria-hidden
              className="shrink-0 motion-safe:animate-spin"
            />
            Menghubungkan ke Google…
          </>
        ) : (
          <>
            Lanjutkan dengan Google
            <ArrowUpRight size={16} aria-hidden className="shrink-0" />
          </>
        )}
      </Button>
      {pending && (
        <p role="status" className="sr-only">
          Menghubungkan ke Google.
        </p>
      )}
    </form>
  );
}
