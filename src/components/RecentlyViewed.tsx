"use client";

import { useQuery } from "@tanstack/react-query";
import { api, unwrap } from "../lib/api";
import { useLocal } from "../store/uiStore";
import { ProductRail } from "./ProductRail";

/** Son bakılan ürünler tarayıcıda tutulur; ürün verisi API'den tazelenir. */
export function RecentlyViewed({ exclude, title = "Son baktığın ürünler" }: { exclude?: number; title?: string }) {
  const ids = useLocal((s) => s.recent).filter((id) => id !== exclude).slice(0, 12);
  const q = useQuery({
    queryKey: ["byIds", ids.join(",")],
    queryFn: () => api.products.byIds(ids).then(unwrap),
    enabled: ids.length > 0,
  });
  if (!ids.length || !q.data?.content.length) return null;
  const byId = new Map(q.data.content.map((p) => [p.id, p]));
  const ordered = ids.map((id) => byId.get(id)).filter((p) => p !== undefined);
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">{title}</h2>
      </div>
      <ProductRail products={ordered} />
    </section>
  );
}
