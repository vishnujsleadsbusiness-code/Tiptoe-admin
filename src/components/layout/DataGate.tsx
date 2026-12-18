"use client";

import { useEffect, type ReactNode } from "react";
import { API_URL } from "@/lib/api";
import { loadAll, useSyncStore } from "@/store/sync";
import { ErrorState, Spinner } from "../ui/states";

/** Refresh in the background when the tab comes back, at most this often (other devices may have changed data). */
const REFRESH_AFTER_MS = 60_000;

/**
 * Loads all store data from the server before showing the admin screens,
 * and refreshes it quietly when the admin comes back to the tab.
 */
export function DataGate({ children }: { children: ReactNode }) {
  const status = useSyncStore((s) => s.status);
  const error = useSyncStore((s) => s.error);

  useEffect(() => {
    if (useSyncStore.getState().status === "idle") loadAll();
    const refresh = () => {
      const { status: now, loadedAt } = useSyncStore.getState();
      if (document.visibilityState === "visible" && now === "ready" && Date.now() - (loadedAt ?? 0) > REFRESH_AFTER_MS) {
        loadAll({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (status === "ready") return <>{children}</>;

  if (status === "error") {
    return (
      <ErrorState
        className="min-h-[60vh]"
        title="Couldn't load the store data"
        description={`${error ?? "The server did not answer."} (API: ${API_URL})`}
        onRetry={() => loadAll()}
      />
    );
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner label="Loading store data…" />
    </div>
  );
}
