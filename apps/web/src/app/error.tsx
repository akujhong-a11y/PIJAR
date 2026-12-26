"use client";

import { Button } from "@/components/button";

export default function RouteError({ reset }: { reset: () => void }) {
  return (
    <section className="shell space-y-5 py-20">
      <h1 className="font-display text-4xl">Halaman gagal dimuat</h1>
      <Button onClick={reset}>Coba lagi</Button>
    </section>
  );
}
