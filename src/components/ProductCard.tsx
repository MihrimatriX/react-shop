"use client";

import Link from "next/link";
import type { Product } from "../types/api";
import { formatTry } from "../lib/format";
import { useFavoriteIds, useToggleFavorite } from "../store/favorites";
import { Icon } from "./ui/Icon";
import { Stars } from "./ui/Stars";

export function ProductCard({ product: p, priority }: { product: Product; priority?: boolean }) {
  const discount = p.discount ?? 0;
  const inStock = p.unitInStock > 0;
  const favs = useFavoriteIds();
  const toggleFav = useToggleFavorite();
  const isFav = favs.data?.includes(p.id) ?? false;
  const best = (p.soldCount ?? 0) > 6000;

  return (
    <article className={`pcard${inStock ? "" : " is-out"}`}>
      <Link href={`/product/${p.id}`} className="pcard__media" aria-label={p.productName}>
        <img className="pcard__img" src={p.imageUrl} alt="" loading={priority ? "eager" : "lazy"} width={600} height={600} />
        {p.images?.[2] ? <img className="pcard__img pcard__img--alt" src={p.images[2]} alt="" loading="lazy" width={600} height={600} /> : null}
        <span className="pcard__badges">
          {best ? <span className="tag tag--dark">Çok satan</span> : null}
          {p.isNew ? <span className="tag tag--new">Yeni</span> : null}
          {discount >= 25 ? <span className="tag tag--flash"><Icon name="bolt" size={12} /> Flaş</span> : null}
        </span>
        {!inStock ? <span className="pcard__soldout">Tükendi</span> : null}
      </Link>
      <button
        type="button"
        className={`pcard__fav${isFav ? " is-on" : ""}`}
        aria-pressed={isFav}
        aria-label={isFav ? "Favorilerden çıkar" : "Favorilere ekle"}
        onClick={() => toggleFav(p.id, !isFav)}
      >
        <Icon name="heart" size={18} filled={isFav} />
      </button>
      <Link href={`/product/${p.id}`} className="pcard__body">
        <p className="pcard__title">
          <strong>{p.brand}</strong> {p.brand && p.productName.startsWith(p.brand) ? p.productName.slice(p.brand.length + 1) : p.productName}
        </p>
        {p.reviewCount ? (
          <span className="pcard__rating">
            <Stars value={p.rating} size={12} />
            <span className="muted">({p.reviewCount})</span>
          </span>
        ) : null}
        {p.colors && p.colors.length > 1 ? (
          <span className="pcard__swatches" aria-label={`${p.colors.length} renk seçeneği`}>
            {p.colors.slice(0, 4).map((c) => (
              <i key={c.name} style={{ background: c.hex }} title={c.name} />
            ))}
            {p.colors.length > 4 ? <small>+{p.colors.length - 4}</small> : null}
          </span>
        ) : null}
        <span className="pcard__price">
          {discount > 0 ? (
            <>
              <s>{formatTry(p.unitPrice)}</s>
              <span className="pcard__off">%{discount}</span>
            </>
          ) : null}
          <b>{formatTry(p.price)}</b>
        </span>
        <span className="pcard__perks">
          {p.fastDelivery && inStock ? (
            <span className="perk perk--fast">
              <Icon name="truck" size={13} /> Yarın kapında
            </span>
          ) : null}
          {p.freeShipping ? <span className="perk">Kargo bedava</span> : null}
        </span>
      </Link>
    </article>
  );
}
