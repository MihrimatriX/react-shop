"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ProductCard } from "../../components/ProductCard";
import { Icon } from "../../components/ui/Icon";
import { api, unwrap } from "../../lib/api";
import { useFavoriteIds } from "../../store/favorites";

export function FavoritesPage() {
  const ids = useFavoriteIds();
  const list = ids.data ?? [];
  // Kartlar tam ürün verisiyle çizilir; kalbe basınca kart iyimser olarak listeden düşer.
  const q = useQuery({
    queryKey: ["byIds", [...list].sort().join(",")],
    queryFn: () => api.products.byIds(list).then(unwrap),
    enabled: list.length > 0,
    placeholderData: (prev) => prev,
  });
  const products = q.data?.content.filter((p) => list.includes(p.id)) ?? [];

  return (
    <div>
      <h1 className="page-title">
        Favorilerim <span className="muted">({list.length})</span>
      </h1>
      {ids.isLoading ? <div className="skeleton skeleton--block" /> : null}
      {ids.data && list.length === 0 ? (
        <div className="empty-state">
          <Icon name="heart" size={40} />
          <h2>Henüz favorin yok</h2>
          <p className="muted">Beğendiğin ürünlerdeki kalbe dokun, burada biriksin.</p>
          <Link href="/shop" className="btn btn-primary">
            Ürünleri keşfet
          </Link>
        </div>
      ) : null}
      <div className="grid-products grid-products--4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}
