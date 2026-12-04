import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { api, unwrap } from "../lib/api";
import { useAuthStore } from "./authStore";
import { useToast } from "./uiStore";

/** Favori ürün kimlikleri: kartlardaki kalp ikonları tek sorgudan beslenir. */
export function useFavoriteIds() {
  const token = useAuthStore((s) => s.user?.token);
  return useQuery({
    queryKey: ["favIds", token],
    queryFn: () => api.favorites.ids(token!).then(unwrap),
    enabled: !!token,
    staleTime: 60_000,
  });
}

export function useToggleFavorite() {
  const token = useAuthStore((s) => s.user?.token);
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast((s) => s.show);
  const m = useMutation({
    mutationFn: async ({ id, on }: { id: number; on: boolean }) => {
      const r = on ? await api.favorites.add(token!, id) : await api.favorites.remove(token!, id);
      unwrap(r);
      return { id, on };
    },
    // İyimser güncelleme: kalp anında dolar, hata olursa geri alınır.
    onMutate: ({ id, on }) => {
      const key = ["favIds", token];
      const prev = qc.getQueryData<number[]>(key) ?? [];
      qc.setQueryData(key, on ? [...prev, id] : prev.filter((x) => x !== id));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["favIds", token], ctx?.prev);
      toast({ title: "Favori güncellenemedi", body: e.message, tone: "error" });
    },
    onSuccess: ({ on }) => {
      void qc.invalidateQueries({ queryKey: ["favorites"] });
      toast(on ? { title: "Favorilere eklendi", href: "/account/favorites", action: "Favorilerim" } : { title: "Favorilerden çıkarıldı" });
    },
  });
  return (id: number, on: boolean) => {
    if (!token) {
      router.push(`/login?from=${encodeURIComponent(pathname)}`);
      return;
    }
    m.mutate({ id, on });
  };
}
