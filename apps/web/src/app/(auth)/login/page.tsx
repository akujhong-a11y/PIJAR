import { CircleAlert, Info } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { GoogleButton } from "@/features/auth/google-button";
import { safeDestination } from "@/lib/auth-contract";
import { googleLoginConfig } from "@/services/auth-client";

type Search = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  const [query, config] = await Promise.all([
    searchParams,
    googleLoginConfig(),
  ]);
  const endpoint = config?.google_enabled
    ? new URL("/api/auth/google", config.web_origin).href
    : undefined;
  const error =
    query.error === "restart"
      ? "Sesi masuk sudah berakhir atau tidak cocok. Mulai lagi di tab ini dan pilih akun Google yang ingin digunakan."
      : query.error === "google"
        ? "Google belum dapat menyelesaikan proses masuk. Mulai percobaan baru dan pilih akun Anda."
        : query.error === "rate"
          ? "Terlalu banyak percobaan. Coba lagi sebentar."
          : query.error === "unavailable"
            ? "Layanan masuk sedang tidak tersedia."
            : null;
  const notice =
    query.notice === "logout"
      ? "Anda sudah keluar."
      : query.notice === "session"
        ? "Masuk untuk melanjutkan. Sesi Anda mungkin telah berakhir."
        : null;
  const unavailable = endpoint
    ? null
    : config
      ? "Google Sign-In belum dikonfigurasi di lingkungan ini."
      : "Pemeriksaan layanan masuk sedang tidak tersedia.";
  const feedback = unavailable ?? error;

  return (
    <section className="shell login-layout" aria-labelledby="login-title">
      <div className="min-w-0 space-y-5 border-t-2 border-primary pt-6 md:space-y-6 md:pt-8">
        <h1
          id="login-title"
          className="font-display text-[clamp(2.85rem,5.4vw,5.4rem)] leading-[0.99] tracking-[-0.045em] text-balance"
        >
          Masuk ke PIJAR
        </h1>
        <p className="max-w-sm text-support">
          Pilih akun Google untuk membuka profil dan area yang tersedia bagi
          Anda.
        </p>
        {notice && (
          <p
            role="status"
            className="flex max-w-sm items-start gap-2 border-l-2 border-border pl-3 text-sm text-support"
          >
            <Info size={16} aria-hidden className="mt-1 shrink-0" />
            {notice}
          </p>
        )}
        {feedback && (
          <p
            id="login-feedback"
            role={error && !unavailable ? "alert" : "status"}
            className="flex max-w-sm items-start gap-2.5 border-l-2 border-accent bg-paper px-3.5 py-3 text-sm font-bold text-accent-ink"
          >
            <CircleAlert size={17} aria-hidden className="mt-0.5 shrink-0" />
            {feedback}
          </p>
        )}
        <GoogleButton
          endpoint={endpoint}
          destination={safeDestination(query.next)}
          describedBy={feedback ? "login-feedback" : undefined}
        />
        {(!config || query.error === "unavailable") && (
          <Link
            href="/status"
            className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
          >
            Periksa status layanan
          </Link>
        )}
      </div>
      <figure>
        <div className="photo-frame login-photo">
          <Image
            src="/pijar-event.webp"
            alt="Meja acara sebelum tamu tiba di taman"
            fill
            sizes="(min-width: 1280px) 560px, (min-width: 864px) 49vw, 91vw"
          />
        </div>
        <figcaption className="mt-2 border-t border-border pt-2 text-sm text-support">
          Ilustrasi suasana acara
        </figcaption>
      </figure>
    </section>
  );
}
