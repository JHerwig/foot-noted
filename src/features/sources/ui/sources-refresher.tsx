"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const REFRESH_INTERVAL_MS = 3000;

// Renders nothing. While `active`, it asks the server for the current list every few seconds, so
// a status change shows up without reloading. It stops by itself once nothing is open.
export function SourcesRefresher({ active }: Readonly<{ active: boolean }>) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [active, router]);

  return null;
}
