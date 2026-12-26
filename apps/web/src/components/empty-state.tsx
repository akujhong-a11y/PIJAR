import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Button } from "./button";

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="shell space-y-5 py-20">
      <h1 className="font-display text-4xl tracking-tight md:text-6xl">
        {title}
      </h1>
      <p className="max-w-lg text-support">{description}</p>
      <Button asChild>
        <Link href="/">
          Kembali ke beranda <ArrowUpRight size={16} aria-hidden />
        </Link>
      </Button>
    </section>
  );
}
