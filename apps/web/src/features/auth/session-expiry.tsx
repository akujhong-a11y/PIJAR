"use client";

import { useEffect } from "react";

export function SessionExpiry({ expiresAt }: { expiresAt: string }) {
  useEffect(() => {
    const expiry = Date.parse(expiresAt);
    const leave = () => window.location.replace("/login?notice=session");
    const timer = window.setTimeout(leave, Math.max(0, expiry - Date.now()));
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() >= expiry)
        leave();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [expiresAt]);
  return null;
}
