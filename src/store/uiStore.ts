import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Tarayıcıya özel, sunucuya gitmeyen tercihler: son bakılanlar, karşılaştırma listesi, tema. */
type Theme = "light" | "dark" | "system";

interface LocalState {
  recent: number[];
  compare: number[];
  theme: Theme;
  pushRecent: (id: number) => void;
  toggleCompare: (id: number) => "added" | "removed" | "full";
  clearCompare: () => void;
  setTheme: (t: Theme) => void;
}

export const COMPARE_MAX = 4;

export const useLocal = create<LocalState>()(
  persist(
    (set, get) => ({
      recent: [],
      compare: [],
      theme: "system",
      pushRecent: (id) => set((s) => ({ recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 16) })),
      toggleCompare: (id) => {
        const { compare } = get();
        if (compare.includes(id)) {
          set({ compare: compare.filter((x) => x !== id) });
          return "removed";
        }
        if (compare.length >= COMPARE_MAX) return "full";
        set({ compare: [...compare, id] });
        return "added";
      },
      clearCompare: () => set({ compare: [] }),
      setTheme: (theme) => {
        set({ theme });
        applyTheme(theme);
      },
    }),
    { name: "kapidamart-local", skipHydration: true },
  ),
);

export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

// ---------------------------------------------------------------- bildirim (toast)

export type Toast = { id: number; title: string; body?: string; image?: string; href?: string; action?: string; tone?: "ok" | "error" };

interface ToastState {
  toasts: Toast[];
  show: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
}

let nextToast = 1;
export const useToast = create<ToastState>()((set, get) => ({
  toasts: [],
  show: (t) => {
    const id = nextToast++;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }));
    setTimeout(() => get().dismiss(id), 3800);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));
