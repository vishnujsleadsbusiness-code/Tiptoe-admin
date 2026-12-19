import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_PREFIX } from "./prefix"; // was "./createEntityStore"

interface UIState {
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  toggleSidebar: () => void;
  setMobileSidebar: (open: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileSidebar: (open) => set({ mobileSidebarOpen: open }),
    }),
    {
      name: `${STORAGE_PREFIX}ui`,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed }) as UIState,
    },
  ),
);

/* ---------------- Toasts ---------------- */

export type ToastType = "success" | "error" | "info" | "warning";
export type ToastPosition = "bottom" | "top";

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  position?: ToastPosition;
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = Math.random().toString(36).slice(2);
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
    setTimeout(() => get().dismiss(id), t.type === "error" ? 5500 : 3800);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

export const toast = {
  success: (title: string, description?: string, opts?: { position?: ToastPosition }) =>
    useToastStore.getState().push({ type: "success", title, description, ...opts }),
  error: (title: string, description?: string, opts?: { position?: ToastPosition }) =>
    useToastStore.getState().push({ type: "error", title, description, ...opts }),
  info: (title: string, description?: string, opts?: { position?: ToastPosition }) =>
    useToastStore.getState().push({ type: "info", title, description, ...opts }),
  warning: (title: string, description?: string, opts?: { position?: ToastPosition }) =>
    useToastStore.getState().push({ type: "warning", title, description, ...opts }),
};
