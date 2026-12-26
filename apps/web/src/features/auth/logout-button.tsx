"use client";

import { LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <form
      action="/api/auth/logout"
      method="post"
      onSubmit={() => setPending(true)}
    >
      <Button type="submit" disabled={pending} aria-busy={pending}>
        <LogOut size={16} aria-hidden />
        {pending ? "Sedang keluar…" : "Keluar"}
      </Button>
    </form>
  );
}
