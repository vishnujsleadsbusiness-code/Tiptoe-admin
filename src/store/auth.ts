import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { AdminUser } from "@/types";
import { STORAGE_PREFIX } from "./createEntityStore";

/**
 * DEMO AUTHENTICATION ONLY.
 * Credentials live in LocalStorage so the "change password" and "reset password"
 * flows can be demonstrated. This is NOT secure and must never be used in production.
 */

export const DEMO_EMAIL = "admin@tiptoe.com";
export const DEMO_PASSWORD = "Admin@123";
const SESSION_FLAG = `${STORAGE_PREFIX}session-active`;

interface ResetToken {
  token: string;
  email: string;
  expiresAt: number;
}

interface AuthState {
  user: AdminUser | null;
  isAuthenticated: boolean;
  remember: boolean;
  lastLoginAt: string | null;
  credentials: { email: string; password: string };
  resetToken: ResetToken | null;
  login: (email: string, password: string, remember: boolean) => { ok: true } | { ok: false; error: string };
  logout: () => void;
  changePassword: (current: string, next: string) => { ok: boolean; error?: string };
  requestReset: (email: string) => { ok: boolean; token?: string; error?: string };
  resetPassword: (token: string, next: string) => { ok: boolean; error?: string };
  updateUser: (patch: Partial<AdminUser>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      remember: false,
      lastLoginAt: null,
      credentials: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
      resetToken: null,

      login: (email, password, remember) => {
        const { credentials } = get();
        if (email.trim().toLowerCase() !== credentials.email.toLowerCase() || password !== credentials.password) {
          return { ok: false, error: "Invalid email or password. Use the demo credentials shown below." };
        }
        sessionStorage.setItem(SESSION_FLAG, "1");
        set({
          isAuthenticated: true,
          remember,
          lastLoginAt: new Date().toISOString(),
          user: { name: "Aditi Rao", email: credentials.email, role: "Super Admin" },
        });
        return { ok: true };
      },

      logout: () => {
        sessionStorage.removeItem(SESSION_FLAG);
        set({ isAuthenticated: false, user: null, remember: false });
      },

      changePassword: (current, next) => {
        const { credentials } = get();
        if (current !== credentials.password) return { ok: false, error: "Current password is incorrect." };
        set({ credentials: { ...credentials, password: next } });
        return { ok: true };
      },

      requestReset: (email) => {
        const { credentials } = get();
        if (email.trim().toLowerCase() !== credentials.email.toLowerCase()) {
          return { ok: false, error: "No admin account found with that email." };
        }
        const token = Math.random().toString(36).slice(2, 10).toUpperCase();
        set({ resetToken: { token, email, expiresAt: Date.now() + 15 * 60_000 } });
        return { ok: true, token };
      },

      resetPassword: (token, next) => {
        const { resetToken, credentials } = get();
        if (!resetToken || resetToken.token !== token) return { ok: false, error: "This reset link is invalid." };
        if (Date.now() > resetToken.expiresAt) return { ok: false, error: "This reset link has expired." };
        set({ credentials: { ...credentials, password: next }, resetToken: null });
        return { ok: true };
      },

      updateUser: (patch) => {
        const { user, credentials } = get();
        set({
          user: user ? { ...user, ...patch } : user,
          credentials: patch.email ? { ...credentials, email: patch.email } : credentials,
        });
      },
    }),
    {
      name: `${STORAGE_PREFIX}auth`,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) =>
        ({
          user: s.user,
          isAuthenticated: s.isAuthenticated,
          remember: s.remember,
          lastLoginAt: s.lastLoginAt,
          credentials: s.credentials,
          resetToken: s.resetToken,
        }) as AuthState,
      // "Remember me" off → session ends when the browser session ends.
      onRehydrateStorage: () => (state) => {
        if (!state || typeof window === "undefined") return;
        if (state.isAuthenticated && !state.remember && !sessionStorage.getItem(SESSION_FLAG)) {
          state.logout();
        }
      },
    },
  ),
);
