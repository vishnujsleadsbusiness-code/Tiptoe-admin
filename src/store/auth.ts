import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api, configureApi, errorMessage } from "@/lib/api";
import type { AdminUser } from "@/types";
import { STORAGE_PREFIX } from "./prefix";
import { toast } from "./ui";

/**
 * Sign-in through the TIPTOE API. The server checks the email and password and returns a signed
 * token (valid 12 hours, or 30 days with "Remember me"); every API call sends it.
 * The demo account below is the API's first account (ADMIN_EMAIL / ADMIN_PASSWORD on the server).
 */

export const DEMO_EMAIL = "admin@tiptoe.com";
export const DEMO_PASSWORD = "Admin@123";
const SESSION_FLAG = `${STORAGE_PREFIX}session-active`;

type Result = { ok: true } | { ok: false; error: string };

interface AuthState {
  user: AdminUser | null;
  isAuthenticated: boolean;
  remember: boolean;
  lastLoginAt: string | null;
  token: string | null;
  login: (email: string, password: string, remember: boolean) => Promise<Result>;
  logout: () => void;
  changePassword: (current: string, next: string) => Promise<{ ok: boolean; error?: string }>;
  requestReset: (email: string) => Promise<{ ok: boolean; token?: string; error?: string }>;
  resetPassword: (token: string, next: string) => Promise<{ ok: boolean; error?: string }>;
  updateUser: (patch: Partial<AdminUser>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      remember: false,
      lastLoginAt: null,
      token: null,

      login: async (email, password, remember) => {
        try {
          const res = await api<{ token: string; user: AdminUser }>("POST", "/api/auth/login", { email, password, remember }, { auth: false });
          sessionStorage.setItem(SESSION_FLAG, "1");
          set({ isAuthenticated: true, remember, token: res.token, user: res.user, lastLoginAt: new Date().toISOString() });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: errorMessage(e) };
        }
      },

      logout: () => {
        sessionStorage.removeItem(SESSION_FLAG);
        set({ isAuthenticated: false, user: null, remember: false, token: null });
      },

      changePassword: async (current, next) => {
        try {
          await api("POST", "/api/auth/password", { current, next });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: errorMessage(e) };
        }
      },

      requestReset: async (email) => {
        try {
          const res = await api<{ token: string }>("POST", "/api/auth/reset-request", { email }, { auth: false });
          return { ok: true, token: res.token };
        } catch (e) {
          return { ok: false, error: errorMessage(e) };
        }
      },

      resetPassword: async (token, next) => {
        try {
          await api("POST", "/api/auth/reset", { token, password: next }, { auth: false });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: errorMessage(e) };
        }
      },

      updateUser: (patch) => {
        const before = get().user;
        if (!before) return;
        set({ user: { ...before, ...patch } });
        api<AdminUser>("PATCH", "/api/auth/profile", patch).catch((e) => {
          set({ user: before });
          toast.error("Couldn't save your profile", errorMessage(e));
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
          token: s.token,
        }) as AuthState,
      // "Remember me" off → session ends when the browser session ends.
      onRehydrateStorage: () => (state) => {
        if (!state || typeof window === "undefined") return;
        // Sessions saved before sign-in went through the server have no token: sign in again.
        if (state.isAuthenticated && (!state.token || (!state.remember && !sessionStorage.getItem(SESSION_FLAG)))) {
          state.logout();
        }
      },
    },
  ),
);

// Every API call carries the token; a refused token signs the admin out.
configureApi({
  token: () => useAuthStore.getState().token,
  unauthorized: () => {
    if (!useAuthStore.getState().isAuthenticated) return;
    useAuthStore.getState().logout();
    toast.warning("Signed out", "Your session has ended. Please sign in again.");
  },
});

// ------------------------------------------------------------------
// Previous version (demo sign-in checked in the browser), kept for reference.
// ------------------------------------------------------------------
// import { create } from "zustand";
// import { createJSONStorage, persist } from "zustand/middleware";
// import type { AdminUser } from "@/types";
// import { STORAGE_PREFIX } from "./createEntityStore";
// 
// /**
//  * DEMO AUTHENTICATION ONLY.
//  * Credentials live in LocalStorage so the "change password" and "reset password"
//  * flows can be demonstrated. This is NOT secure and must never be used in production.
//  */
// 
// export const DEMO_EMAIL = "admin@tiptoe.com";
// export const DEMO_PASSWORD = "Admin@123";
// const SESSION_FLAG = `${STORAGE_PREFIX}session-active`;
// 
// interface ResetToken {
//   token: string;
//   email: string;
//   expiresAt: number;
// }
// 
// interface AuthState {
//   user: AdminUser | null;
//   isAuthenticated: boolean;
//   remember: boolean;
//   lastLoginAt: string | null;
//   credentials: { email: string; password: string };
//   resetToken: ResetToken | null;
//   login: (email: string, password: string, remember: boolean) => { ok: true } | { ok: false; error: string };
//   logout: () => void;
//   changePassword: (current: string, next: string) => { ok: boolean; error?: string };
//   requestReset: (email: string) => { ok: boolean; token?: string; error?: string };
//   resetPassword: (token: string, next: string) => { ok: boolean; error?: string };
//   updateUser: (patch: Partial<AdminUser>) => void;
// }
// 
// export const useAuthStore = create<AuthState>()(
//   persist(
//     (set, get) => ({
//       user: null,
//       isAuthenticated: false,
//       remember: false,
//       lastLoginAt: null,
//       credentials: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
//       resetToken: null,
// 
//       login: (email, password, remember) => {
//         const { credentials } = get();
//         if (email.trim().toLowerCase() !== credentials.email.toLowerCase() || password !== credentials.password) {
//           return { ok: false, error: "Invalid email or password. Use the demo credentials shown below." };
//         }
//         sessionStorage.setItem(SESSION_FLAG, "1");
//         set({
//           isAuthenticated: true,
//           remember,
//           lastLoginAt: new Date().toISOString(),
//           user: { name: "Aditi Rao", email: credentials.email, role: "Super Admin" },
//         });
//         return { ok: true };
//       },
// 
//       logout: () => {
//         sessionStorage.removeItem(SESSION_FLAG);
//         set({ isAuthenticated: false, user: null, remember: false });
//       },
// 
//       changePassword: (current, next) => {
//         const { credentials } = get();
//         if (current !== credentials.password) return { ok: false, error: "Current password is incorrect." };
//         set({ credentials: { ...credentials, password: next } });
//         return { ok: true };
//       },
// 
//       requestReset: (email) => {
//         const { credentials } = get();
//         if (email.trim().toLowerCase() !== credentials.email.toLowerCase()) {
//           return { ok: false, error: "No admin account found with that email." };
//         }
//         const token = Math.random().toString(36).slice(2, 10).toUpperCase();
//         set({ resetToken: { token, email, expiresAt: Date.now() + 15 * 60_000 } });
//         return { ok: true, token };
//       },
// 
//       resetPassword: (token, next) => {
//         const { resetToken, credentials } = get();
//         if (!resetToken || resetToken.token !== token) return { ok: false, error: "This reset link is invalid." };
//         if (Date.now() > resetToken.expiresAt) return { ok: false, error: "This reset link has expired." };
//         set({ credentials: { ...credentials, password: next }, resetToken: null });
//         return { ok: true };
//       },
// 
//       updateUser: (patch) => {
//         const { user, credentials } = get();
//         set({
//           user: user ? { ...user, ...patch } : user,
//           credentials: patch.email ? { ...credentials, email: patch.email } : credentials,
//         });
//       },
//     }),
//     {
//       name: `${STORAGE_PREFIX}auth`,
//       storage: createJSONStorage(() => localStorage),
//       partialize: (s) =>
//         ({
//           user: s.user,
//           isAuthenticated: s.isAuthenticated,
//           remember: s.remember,
//           lastLoginAt: s.lastLoginAt,
//           credentials: s.credentials,
//           resetToken: s.resetToken,
//         }) as AuthState,
//       // "Remember me" off → session ends when the browser session ends.
//       onRehydrateStorage: () => (state) => {
//         if (!state || typeof window === "undefined") return;
//         if (state.isAuthenticated && !state.remember && !sessionStorage.getItem(SESSION_FLAG)) {
//           state.logout();
//         }
//       },
//     },
//   ),
// );
