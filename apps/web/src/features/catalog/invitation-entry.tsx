"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Alert } from "@/components/feedback";
import {
  CatalogError,
  catalogMessage,
  eventSchema,
  writeCatalog,
} from "./catalog-http";

const storageKey = "pijar:pending-invitation";
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function InvitationEntry({ guest }: { guest: boolean }) {
  const router = useRouter();
  const token = useRef("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [eventId, setEventId] = useState("");

  useEffect(() => {
    function captureFragment() {
      const fragment = window.location.hash.slice(1);
      if (!fragment) return false;
      token.current = tokenPattern.test(fragment) ? fragment : "";
      window.history.replaceState(window.history.state, "", "/invite");
      try {
        if (token.current)
          window.sessionStorage.setItem(storageKey, token.current);
        else window.sessionStorage.removeItem(storageKey);
      } catch {
        // An authenticated visitor can still redeem the token in the current page.
      }
      return true;
    }
    function onInvitationChange() {
      if (!captureFragment()) return;
      setError("");
      setEventId("");
    }
    if (!captureFragment()) {
      try {
        token.current = window.sessionStorage.getItem(storageKey) ?? "";
      } catch {
        /* unavailable in this tab */
      }
    }
    window.addEventListener("hashchange", onInvitationChange);
    return () => window.removeEventListener("hashchange", onInvitationChange);
  }, []);

  async function redeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!tokenPattern.test(token.current)) {
      setError(
        "Tautan undangan tidak ditemukan atau tidak valid. Buka kembali tautan undangan asli di tab ini.",
      );
      return;
    }
    setPending(true);
    setError("");
    const submittedToken = token.current;
    try {
      const result = await writeCatalog(
        "invitations/redeem",
        eventSchema,
        "POST",
        { token: submittedToken },
      );
      if (token.current !== submittedToken) return;
      token.current = "";
      try {
        window.sessionStorage.removeItem(storageKey);
      } catch {
        /* unavailable in this tab */
      }
      setEventId(result.id);
      router.replace(`/client/events/${result.id}`);
    } catch (failure) {
      if (token.current === submittedToken) {
        setError(
          failure instanceof CatalogError &&
            failure.code === "invitation_unavailable"
            ? "Undangan ini tidak dapat digunakan. Tautannya mungkin kedaluwarsa, sudah dicabut, atau mencapai batas penggunaan. Minta tautan baru kepada penyelenggara."
            : catalogMessage(failure),
        );
      }
    } finally {
      setPending(false);
    }
  }

  if (eventId)
    return (
      <div className="space-y-3">
        <Alert tone="success" role="status">
          Akses tersedia. Membuka acara…
        </Alert>
        <Button asChild>
          <Link href={`/client/events/${eventId}`}>Buka acara</Link>
        </Button>
      </div>
    );
  if (guest)
    return (
      <div className="space-y-3">
        <p className="text-sm text-support">
          Masuk dengan akun Google di tab ini. Anda akan kembali ke undangan
          untuk membuka dokumentasi.
        </p>
        <Button asChild>
          <Link href="/login?next=/invite" prefetch={false}>
            Masuk untuk menerima undangan
          </Link>
        </Button>
      </div>
    );
  return (
    <form
      onSubmit={(event) => void redeem(event)}
      className="space-y-3"
      aria-busy={pending}
    >
      <p className="text-sm text-support">
        Undangan akan diterima dengan akun yang sedang aktif.
      </p>
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending ? "Memeriksa undangan…" : "Terima undangan"}
      </Button>
      {error && (
        <Alert tone="danger" role="alert">
          {error}
        </Alert>
      )}
    </form>
  );
}
