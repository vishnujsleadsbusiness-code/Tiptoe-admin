"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";

/**
 * The admin reads all of its data from LocalStorage, so its UI renders only in the browser.
 * `use(browser())` suspends during prerendering; the nearest <Suspense> fallback is shown
 * as the initial HTML and the real UI renders on the client with persisted data in place.
 */
export function BrowserGate({ children }: { children: ReactNode }) {
  use(browser("TIPTOE admin data lives in LocalStorage."));
  return <>{children}</>;
}
