"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ProductRail } from "../components/ProductRail";
import { Icon } from "../components/ui/Icon";
import { api, unwrap } from "../lib/api";
import { formatTry } from "../lib/format";
import { useAuthStore } from "../store/authStore";
import { useCart, useSetCart } from "../store/cartStore";
import { useToast } from "../store/uiStore";
import type { CartDto } from "../types/api";

export function CartPage() {
  const token = useAuthStore((s) => s.user?.token);
  const cart = useCart();
  const setCart = useSetCart();
  const toast = useToast((s) => s.show);
  const [code, setCode] = useState("");

  const recs = useQuery({ queryKey: ["bestsellers"], queryFn: () => api.products.bestsellers().then(unwrap) });
  const coupons = useQuery({ queryKey: ["coupons"], queryFn: () => api.checkout.coupons().then(unwrap) });

  const update = useMutation({
    mutationFn: ({ lineId, quantity }: { lineId: string; quantity: number }) =>
      (quantity > 0 ? api.cart.update(token!, lineId, quantity) : api.cart.remove(token!, lineId)).then(unwrap),
    onSuccess: setCart,
    onError: (e) => toast({ title: "Sepet güncellenemedi", body: e.message, tone: "error" }),
  });

  const coupon = useMutation({
    mutationFn: (c: string | null) => (c ? api.cart.applyCoupon(token!, c) : api.cart.removeCoupon(token!)).then(unwrap),
    onSuccess: (c: CartDto) => {
      setCart(c);
      setCode("");
    },
  });

  if (!token) {
    return (
      <div className="container page">
        <div className="empty-state">
          <Icon name="cart" size={44} />
          <h1>Sepetin hesabına bağlı</h1>
          <p className="muted">Ürün eklemek ve sepetini görmek için giriş yap. Demo hesap: demo@kapidamart.com / demo123</p>
          <Link href="/login?from=%2Fcart" className="btn btn-primary">
            Giriş yap
          </Link>
        </div>
      </div>
    );
  }

  if (cart.isError) return <p className="container page error">{cart.error.message}</p>;
  if (!cart.data) {
    return (
      <div className="container page">
        <div className="skeleton skeleton--block" />
      </div>
    );
  }

  const c = cart.data;
  const freePct = Math.min(100, (c.totalAmount / 250) * 100);

  if (c.items.length === 0) {
    return (
      <div className="container page">
        <div className="empty-state">
          <Icon name="cart" size={44} />
          <h1>Sepetin şu an boş</h1>
          <p className="muted">Binlerce ürün ve günlük fırsatlar seni bekliyor.</p>
          <Link href="/shop" className="btn btn-primary">
            Alışverişe başla
          </Link>
        </div>
        {recs.data ? (
          <section className="section">
            <h2 className="section-title">Çok satanlar</h2>
            <ProductRail products={recs.data} />
          </section>
        ) : null}
      </div>
    );
  }

  function onCoupon(e: FormEvent) {
    e.preventDefault();
    if (code.trim()) coupon.mutate(code.trim());
  }

  return (
    <div className="container page">
      <h1 className="page-title">
        Sepetim <span className="muted">({c.totalItems} ürün)</span>
      </h1>
      <div className="cart">
        <div className="cart__main">
          <div className={`freeship${c.freeShippingRemaining === 0 ? " is-done" : ""}`}>
            <Icon name="truck" />
            <div>
              {c.freeShippingRemaining > 0 ? (
                <span>
                  <b>{formatTry(c.freeShippingRemaining)}</b> daha ekle, <b>kargo bedava</b> olsun!
                </span>
              ) : (
                <span>
                  Tebrikler, <b>kargon bedava!</b>
                </span>
              )}
              <span className="bar">
                <i style={{ width: `${freePct}%` }} />
              </span>
            </div>
          </div>

          <ul className="list-plain cart__lines">
            {c.items.map((it) => (
              <li key={it.lineId} className="cline">
                <Link href={`/product/${it.productId}`} className="cline__img">
                  <img src={it.productImageUrl} alt="" width={110} height={110} />
                </Link>
                <div className="cline__info">
                  <Link href={`/product/${it.productId}`} className="cline__name">
                    {it.productName}
                  </Link>
                  <span className="cline__variant">
                    {[it.color && `Renk: ${it.color}`, it.size && `Beden: ${it.size}`].filter(Boolean).join(" · ")}
                  </span>
                  <span className="ok small">
                    <Icon name="truck" size={13} /> Tahmini teslimat 2-3 iş günü
                  </span>
                  {it.unitInStock < 10 ? <span className="warn small">Son {it.unitInStock} ürün</span> : null}
                </div>
                <div className="qty qty--sm" role="group" aria-label="Adet">
                  <button type="button" disabled={update.isPending} onClick={() => update.mutate({ lineId: it.lineId, quantity: it.quantity - 1 })} aria-label={it.quantity === 1 ? "Kaldır" : "Azalt"}>
                    <Icon name={it.quantity === 1 ? "trash" : "minus"} size={15} />
                  </button>
                  <span>{it.quantity}</span>
                  <button type="button" disabled={update.isPending || it.quantity >= Math.min(it.unitInStock, 10)} onClick={() => update.mutate({ lineId: it.lineId, quantity: it.quantity + 1 })} aria-label="Artır">
                    <Icon name="plus" size={15} />
                  </button>
                </div>
                <div className="cline__price">
                  {it.listPrice > it.unitPrice ? <s>{formatTry(it.listPrice * it.quantity)}</s> : null}
                  <b>{formatTry(it.totalPrice)}</b>
                  <button type="button" className="link-btn small" disabled={update.isPending} onClick={() => update.mutate({ lineId: it.lineId, quantity: 0 })}>
                    Sil
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <aside className="summary">
          <h2>Sipariş özeti</h2>
          <dl>
            <div>
              <dt>Ürünler ({c.totalItems})</dt>
              <dd>{formatTry(c.totalAmount + c.savings)}</dd>
            </div>
            {c.savings > 0 ? (
              <div className="ok">
                <dt>İndirimler</dt>
                <dd>−{formatTry(c.savings)}</dd>
              </div>
            ) : null}
            {c.coupon ? (
              <div className="ok">
                <dt>Kupon ({c.coupon.code})</dt>
                <dd>{c.coupon.freeShipping ? "Kargo bedava" : `−${formatTry(c.coupon.discount)}`}</dd>
              </div>
            ) : null}
            <div>
              <dt>Kargo</dt>
              <dd>{c.shippingFee ? formatTry(c.shippingFee) : <span className="ok">Bedava</span>}</dd>
            </div>
            <div className="summary__total">
              <dt>Toplam</dt>
              <dd>{formatTry(c.grandTotal)}</dd>
            </div>
          </dl>

          {c.coupon ? (
            <div className="coupon-applied">
              <Icon name="tag" size={16} />
              <span>
                <b>{c.coupon.code}</b>
                <small>{c.coupon.description}</small>
              </span>
              <button type="button" className="link-btn small" onClick={() => coupon.mutate(null)}>
                Kaldır
              </button>
            </div>
          ) : (
            <form className="coupon" onSubmit={onCoupon}>
              <input className="input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Kupon kodu" aria-label="Kupon kodu" />
              <button type="submit" className="btn btn-ghost" disabled={coupon.isPending || !code.trim()}>
                Uygula
              </button>
            </form>
          )}
          {coupon.isError ? <p className="error small">{coupon.error.message}</p> : null}
          {c.couponError ? <p className="warn small">{c.couponError}</p> : null}
          {!c.coupon && coupons.data ? (
            <div className="coupon-list">
              <span className="muted small">Kullanılabilir kuponlar</span>
              {coupons.data.map((k) => (
                <button key={k.code} type="button" className="coupon-chip" disabled={coupon.isPending || c.totalAmount < k.minTotal} onClick={() => coupon.mutate(k.code)}>
                  <b>{k.code}</b>
                  <small>{k.description}</small>
                </button>
              ))}
            </div>
          ) : null}

          <Link href="/checkout" className="btn btn-primary btn-lg btn-block">
            Sepeti onayla
          </Link>
          <p className="muted small summary__note">
            <Icon name="lock" size={13} /> Ödeme 3D Secure ile güvenle alınır.
          </p>
        </aside>
      </div>

      {recs.data ? (
        <section className="section">
          <h2 className="section-title">Bunlar da ilgini çekebilir</h2>
          <ProductRail products={recs.data} />
        </section>
      ) : null}

      <div className="buybar show-sm">
        <div>
          <span className="muted small">Toplam</span>
          <b>{formatTry(c.grandTotal)}</b>
        </div>
        <Link href="/checkout" className="btn btn-primary">
          Sepeti onayla
        </Link>
      </div>
    </div>
  );
}
