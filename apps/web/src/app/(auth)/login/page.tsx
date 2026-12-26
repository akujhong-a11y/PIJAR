import Image from "next/image";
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
        ? "Google belum dapat menyelesaikan proses masuk. Coba lagi dan pilih akun yang ingin digunakan."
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

  return (
    <section className="shell hero" aria-labelledby="login-title">
      <div className="min-w-0 space-y-5 border-t-2 border-primary bg-surface px-5 py-8 sm:px-9 sm:py-10">
        <h1
          id="login-title"
          className="font-display text-5xl tracking-tight md:text-7xl"
        >
          Masuk ke PIJAR
        </h1>
        <p className="max-w-sm text-support">
          Pilih akun Google untuk membuka profil dan area yang tersedia bagi
          Anda.
        </p>
        {notice && (
          <p role="status" className="text-support">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="font-bold text-accent-ink">
            {error}
          </p>
        )}
        <GoogleButton
          endpoint={endpoint}
          destination={safeDestination(query.next)}
        />
        {!endpoint && (
          <p className="text-sm text-support">
            {config
              ? "Google Sign-In belum dikonfigurasi di lingkungan ini."
              : "Pemeriksaan layanan masuk sedang tidak tersedia."}
          </p>
        )}
      </div>
      <figure className="photo-frame hidden min-[54rem]:block">
        <Image
          src="/pijar-event.webp"
          alt="Meja acara di taman"
          fill
          sizes="(min-width: 864px) 52vw, 90vw"
        />
      </figure>
    </section>
  );
}
