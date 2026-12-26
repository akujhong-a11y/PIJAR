import { ArrowUpRight, GalleryHorizontalEnd, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/button";

export default function HomePage() {
  return (
    <div className="shell">
      <section className="hero" aria-labelledby="hero-title">
        <div>
          <h1 id="hero-title" className="hero-title">
            Temukan dirimu dalam setiap <em>momen.</em>
          </h1>
          <p className="mb-7 mt-6 max-w-sm text-base text-support md:text-lg">
            PIJAR sedang dibangun untuk membantu peserta menemukan foto mereka
            dalam koleksi acara yang diizinkan.
          </p>
          <Button asChild>
            <Link href="/status">
              Lihat status layanan <ArrowUpRight size={16} aria-hidden />
            </Link>
          </Button>
        </div>
        <figure>
          <div className="photo-frame">
            <Image
              src="/pijar-event.webp"
              alt="Meja panjang berlilin dan kursi rotan di taman sebelum acara dimulai"
              fill
              preload
              sizes="(min-width: 1440px) 760px, (min-width: 864px) 52vw, 90vw"
            />
          </div>
          <figcaption className="mt-2.5 text-sm text-support">
            Ilustrasi suasana acara
          </figcaption>
        </figure>
      </section>
      <section aria-label="Tujuan PIJAR" className="feature-strip">
        <div className="flex gap-4">
          <GalleryHorizontalEnd
            className="mt-0.5 shrink-0 text-accent-ink"
            aria-hidden
          />
          <div>
            <h2 className="font-display text-2xl">Dokumentasi acara</h2>
            <p className="text-support">
              Ruang untuk menyimpan dan berbagi foto dari satu acara.
            </p>
          </div>
        </div>
        <div className="flex gap-4">
          <ShieldCheck
            className="mt-0.5 shrink-0 text-accent-ink"
            aria-hidden
          />
          <div>
            <h2 className="font-display text-2xl">Akses berdasarkan izin</h2>
            <p className="text-support">
              Akses foto dirancang mengikuti izin dari penyelenggara.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
