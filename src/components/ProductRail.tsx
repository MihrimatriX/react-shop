"use client";

import { useRef } from "react";
import type { Product } from "../types/api";
import { ProductCard } from "./ProductCard";
import { Icon } from "./ui/Icon";

/** Yatay kaydırılan ürün şeridi; masaüstünde ok tuşlarıyla sayfa sayfa ilerler. */
export function ProductRail({ products }: { products: Product[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const by = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.9, behavior: "smooth" });
  return (
    <div className="rail">
      <button type="button" className="rail__btn rail__btn--prev" onClick={() => by(-1)} aria-label="Önceki ürünler">
        <Icon name="chevronLeft" />
      </button>
      <div className="rail__track" ref={ref}>
        {products.map((p) => (
          <div key={p.id} className="rail__item">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
      <button type="button" className="rail__btn rail__btn--next" onClick={() => by(1)} aria-label="Sonraki ürünler">
        <Icon name="chevronRight" />
      </button>
    </div>
  );
}
