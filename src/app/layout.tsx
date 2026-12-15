import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { BrowserGate } from "@/components/layout/BrowserGate";
import { LogoMark } from "@/components/layout/Logo";
import { ThemeSync } from "@/components/layout/ThemeSync";
import { Toaster } from "@/components/ui/Toaster";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/**
 * The whole console renders in the browser only (see BrowserGate), so there is no
 * server-rendered shell to validate. Opt out of instant-navigation / static-shell validation.
 */
export const instant = false;

export const metadata: Metadata = {
  title: { default: "TIPTOE Admin", template: "%s · TIPTOE Admin" },
  description: "Premium footwear e-commerce administration console (demo).",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F4F5F7", // was "#090B10" (dark)
  colorScheme: "light dark", // was "dark"
};

/**
 * Runs before first paint so a saved light/dark preference never flashes.
 * Light is the default: until the one-time switch to light has run (tiptoe:light-default), start in light.
 * Was: r.dataset.theme=(t&&t.mode)||"dark"
 */
const THEME_SCRIPT = `try{var s=JSON.parse(localStorage.getItem("tiptoe:settings")||"null");var t=s&&s.state&&s.state.settings&&s.state.settings.theme;var r=document.documentElement;r.dataset.theme=localStorage.getItem("tiptoe:light-default")?((t&&t.mode)||"light"):"light";if(t&&t.accent)r.style.setProperty("--color-accent",t.accent)}catch(e){}`;

function BootScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5">
      <LogoMark className="h-12 w-12 animate-pulse" />
      <div className="h-1 w-40 overflow-hidden rounded-full bg-card-2">
        <div className="h-full w-1/2 animate-shimmer rounded-full bg-[linear-gradient(90deg,transparent,var(--color-accent),transparent)] bg-[length:200%_100%]" />
      </div>
      <p className="text-xs tracking-[0.3em] text-subtle">LOADING CONSOLE</p>
    </div>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="light" /* was "dark" */ suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full bg-bg text-fg">
        <Suspense fallback={<BootScreen />}>
          <BrowserGate>
            <ThemeSync />
            {children}
            <Toaster />
          </BrowserGate>
        </Suspense>
      </body>
    </html>
  );
}
