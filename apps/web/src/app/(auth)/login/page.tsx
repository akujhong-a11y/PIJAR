import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Alert } from "@/components/feedback";
import { GoogleButton } from "@/features/auth/google-button";
import { safeDestination } from "@/lib/auth-contract";
import { googleLoginConfig } from "@/services/auth-client";

type Search = Promise<Record<string, string | string[] | undefined>>;
export const metadata: Metadata = { title: "Masuk ke PIJAR" };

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
        ? "Proses masuk dengan Google belum selesai. Coba lagi dan pilih akun yang ingin digunakan."
        : query.error === "rate"
          ? "Terlalu banyak percobaan. Coba lagi sebentar."
          : query.error === "unavailable"
            ? "Layanan masuk sedang tidak tersedia."
            : null;
  const notice =
    query.notice === "logout"
      ? "Anda sudah keluar."
      : query.notice === "session"
        ? "Sesi Anda mungkin telah berakhir. Masuk kembali untuk melanjutkan."
        : null;
  const unavailable = endpoint
    ? null
    : config
      ? "Google Sign-In belum dikonfigurasi di lingkungan ini."
      : "Pemeriksaan layanan masuk sedang tidak tersedia.";
  const feedback = unavailable ?? error;

  return (
    <section
      className="shell login-layout editorial:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
      aria-labelledby="login-title"
    >
      <div className="min-w-0 border border-border bg-surface px-5 py-5 sm:px-8 sm:py-7 lg:px-10 lg:py-8">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-support underline-offset-4 hover:underline"
        >
          <ArrowLeft size={16} aria-hidden /> Kembali ke beranda
        </Link>
        <h1
          id="login-title"
          className="mt-4 font-display text-page tracking-[-0.04em] text-balance"
        >
          Masuk ke PIJAR
        </h1>
        <p className="mt-3 max-w-sm text-support">
          Gunakan akun Google untuk menerima undangan atau membuka area yang
          tersedia bagi Anda.
        </p>
        <div className="mt-6 space-y-3">
          {notice && (
            <Alert
              role="status"
              tone={query.notice === "logout" ? "success" : "neutral"}
            >
              {notice}
            </Alert>
          )}
          {feedback && (
            <Alert
              id="login-feedback"
              role={error && !unavailable ? "alert" : "status"}
              tone={
                unavailable || query.error === "rate" ? "warning" : "danger"
              }
            >
              {feedback}
            </Alert>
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
        <p className="mt-5 border-t border-border pt-4 text-sm text-support">
          Google memverifikasi akun Anda. Akses ke album mengikuti izin acara.{" "}
          <Link
            href="/#privasi"
            prefetch={false}
            className="font-bold underline underline-offset-4"
          >
            Pelajari privasi foto dan akun
          </Link>
          .
        </p>
      </div>
      <figure>
        <div className="photo-frame aspect-[2/1] editorial:aspect-[4/5]">
          <Image
            src="/pijar-event.webp"
            alt="Meja acara sebelum tamu tiba di taman"
            fill
            sizes="(min-width: 1265px) 520px, (min-width: 864px) 41vw, 91vw"
            className="object-[62%_58%]"
          />
        </div>
        <figcaption className="mt-2 border-t border-border pt-2 text-sm text-support">
          Ilustrasi suasana acara
        </figcaption>
      </figure>
    </section>
  );
}
