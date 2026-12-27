"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { catalogMessage, eventSchema, writeCatalog } from "./catalog-http";
import { textLink } from "./catalog-controls";

const storageKey = "pijar:pending-invitation";
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function InvitationEntry({ guest }: { guest: boolean }) {
  const token = useRef("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [eventId, setEventId] = useState("");

  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    if (fragment) {
      if (tokenPattern.test(fragment)) token.current = fragment;
      window.history.replaceState(window.history.state, "", "/invite");
      try {
        if (token.current)
          window.sessionStorage.setItem(storageKey, token.current);
        else window.sessionStorage.removeItem(storageKey);
      } catch {
        // An authenticated visitor can still redeem the token in the current page.
      }
    } else {
      try {
        token.current = window.sessionStorage.getItem(storageKey) ?? "";
      } catch {
        /* unavailable in this tab */
      }
    }
  }, []);

  async function redeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!tokenPattern.test(token.current)) {
      setError("Buka kembali tautan undangan asli di tab ini.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const result = await writeCatalog(
        "invitations/redeem",
        eventSchema,
        "POST",
        { token: token.current },
      );
      token.current = "";
      try {
        window.sessionStorage.removeItem(storageKey);
      } catch {
        /* unavailable in this tab */
      }
      setEventId(result.id);
    } catch (failure) {
      setError(catalogMessage(failure));
    } finally {
      setPending(false);
    }
  }

  if (eventId)
    return (
      <p role="status">
        Undangan diterima.{" "}
        <Link className={textLink} href={`/client/events/${eventId}`}>
          Buka acara
        </Link>
      </p>
    );
  if (guest)
    return (
      <div className="space-y-3">
        <p>Masuk di tab ini untuk menerima undangan acara.</p>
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
      <p>Terima undangan menggunakan akun yang sedang aktif.</p>
      <Button type="submit" disabled={pending}>
        {pending ? "Memeriksa undangan…" : "Terima undangan"}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
