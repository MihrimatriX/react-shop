"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "../components/ui/Icon";
import { Stars } from "../components/ui/Stars";
import { api, unwrap } from "../lib/api";
import { formatTry } from "../lib/format";
import { COMPARE_MAX, useLocal } from "../store/uiStore";
import type { Product } from "../types/api";

export function ComparePage() {
  const ids = useLocal((s) => s.compare);
  const toggle = useLocal((s) => s.toggleCompare);
  const clear = useLocal((s) => s.clearCompare);
  useEffect(() => {
    void useLocal.persist.rehydrate();
  }, []);

  const q = useQuery({
    queryKey: ["byIds", ids.join(",")],
    queryFn: () => api.products.byIds(ids).then(unwrap),
    enabled: ids.length > 0,
  });
  const byId = new Map(q.data?.content.map((p) => [p.id, p]));
  const products = ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);

  // Tüm ürünlerin özellik başlıklarının birleşimi; marka ve ürün kodu ayrı satırda gösterildiği için atlanır.
  const labels = [...new Set(products.flatMap((p) => p.specs?.map((s) => s.label) ?? []))].filter((l) => l !== "Ürün kodu");
  const cheapest = Math.min(...products.map((p) => p.price));
  const best = Math.max(...products.map((p) => p.rating));

  return (
    <div className="container page">
      <div className="shop__head">
        <div>
          <h1 className="page-title">Ürün karşılaştırma</h1>
          <p className="muted">
            En fazla {COMPARE_MAX} ürünü yan yana karşılaştır. Ürün sayfasındaki <Icon name="compare" size={14} /> düğmesiyle ekle.
          </p>
        </div>
        {ids.length ? (
          <button type="button" className="btn btn-ghost" onClick={clear}>
            Listeyi temizle
          </button>
        ) : null}
      </div>

      {ids.length === 0 ? (
        <div className="empty-state">
          <Icon name="compare" size={40} />
          <h2>Karşılaştırma listen boş</h2>
          <Link href="/shop" className="btn btn-primary">
            Ürünlere göz at
          </Link>
        </div>
      ) : (
        <div className="compare-wrap">
          <table className="compare">
            <thead>
              <tr>
                <th />
                {products.map((p) => (
                  <th key={p.id}>
                    <div className="compare__product">
                      <button type="button" className="icon-btn compare__x" onClick={() => toggle(p.id)} aria-label="Listeden çıkar">
                        <Icon name="x" size={16} />
                      </button>
                      <Link href={`/product/${p.id}`}>
                        <img src={p.imageUrl} alt="" width={160} height={160} />
                        <span>{p.productName}</span>
                      </Link>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Fiyat</th>
                {products.map((p) => (
                  <td key={p.id} className={p.price === cheapest && products.length > 1 ? "is-best" : ""}>
                    <b>{formatTry(p.price)}</b>
                    {p.discount ? <small className="muted"> %{p.discount} indirim</small> : null}
                  </td>
                ))}
              </tr>
              <tr>
                <th>Puan</th>
                {products.map((p) => (
                  <td key={p.id} className={p.rating === best && products.length > 1 ? "is-best" : ""}>
                    <Stars value={p.rating} /> {p.rating.toFixed(1)} <small className="muted">({p.reviewCount})</small>
                  </td>
                ))}
              </tr>
              <tr>
                <th>Kategori</th>
                {products.map((p) => (
                  <td key={p.id}>{p.categoryName}</td>
                ))}
              </tr>
              <tr>
                <th>Satıcı</th>
                {products.map((p) => (
                  <td key={p.id}>
                    {p.seller?.name} <small className="muted">({p.seller?.rating.toFixed(1)})</small>
                  </td>
                ))}
              </tr>
              <tr>
                <th>Teslimat</th>
                {products.map((p) => (
                  <td key={p.id}>{p.unitInStock === 0 ? <span className="error">Tükendi</span> : p.fastDelivery ? <span className="ok">Yarın kapında</span> : "2-3 iş günü"}</td>
                ))}
              </tr>
              <tr>
                <th>Renkler</th>
                {products.map((p) => (
                  <td key={p.id}>
                    <span className="pcard__swatches">
                      {p.colors?.map((c) => <i key={c.name} style={{ background: c.hex }} title={c.name} />) ?? "—"}
                    </span>
                  </td>
                ))}
              </tr>
              {labels.map((l) => (
                <tr key={l}>
                  <th>{l}</th>
                  {products.map((p) => (
                    <td key={p.id}>{p.specs?.find((s) => s.label === l)?.value ?? "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
