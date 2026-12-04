"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "../components/ui/Icon";
import { api, unwrap } from "../lib/api";
import { formatDate, formatDay, formatTry } from "../lib/format";
import { useAuthStore } from "../store/authStore";
import type { ApiResponse, Order } from "../types/api";
import { StatusBadge } from "./OrdersPage";

const FLOW = [
  ["pending", "Sipariş alındı", "check"],
  ["processing", "Hazırlanıyor", "box"],
  ["shipped", "Kargoda", "truck"],
  ["delivered", "Teslim edildi", "home"],
] as const;

export function OrderDetailPage() {
  const sp = useSearchParams();
  const oid = Number(sp.get("id"));
  const isNew = sp.get("yeni") === "1";
  const token = useAuthStore((s) => s.user!.token);
  const qc = useQueryClient();
  const [cancelReason, setCancelReason] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [confirming, setConfirming] = useState<"cancel" | "return" | null>(null);

  const q = useQuery({
    queryKey: ["order", oid],
    queryFn: () => api.orders.one(token, oid).then(unwrap),
  });

  // İptal / iade / demo adımı: hepsi güncel siparişi döndürür. Aynı anda tek aksiyon çalışır.
  const action = useMutation({
    mutationFn: (call: () => Promise<ApiResponse<Order>>) => call().then(unwrap),
    onSuccess: (o) => {
      qc.setQueryData(["order", oid], o);
      void qc.invalidateQueries({ queryKey: ["orders"] });
      setConfirming(null);
    },
  });
  const busy = action.isPending;

  if (q.isLoading) return <div className="container page"><div className="skeleton skeleton--block" /></div>;
  if (!q.data) return <p className="container page error">{q.error?.message ?? "Sipariş bulunamadı."}</p>;

  const o = q.data;
  const canCancel = o.status === "pending" || o.status === "processing";
  const stepIndex = FLOW.findIndex(([s]) => s === o.status);
  const ended = o.status === "cancelled" || o.status === "returnRequested";
  const at = (status: string) => o.timeline?.find((e) => e.status === status)?.at;

  return (
    <div className="container page narrow-wide">
      <Link href="/orders" className="back-link">
        <Icon name="chevronLeft" size={16} /> Siparişlerim
      </Link>

      {isNew ? (
        <div className="success-banner">
          <span className="success-banner__icon">
            <Icon name="check" size={28} />
          </span>
          <div>
            <h1>Siparişin alındı, teşekkürler!</h1>
            <p>
              <b>{o.orderNumber}</b> numaralı siparişin için onay e-postası gönderildi (demo). Tahmini teslimat: <b>{formatDay(o.estimatedDeliveryAt)}</b>
            </p>
          </div>
        </div>
      ) : null}

      <div className="order-head">
        <div>
          <h1 className="page-title">{o.orderNumber}</h1>
          <p className="muted">
            {formatDate(o.createdAt)} · {o.items.length} ürün · <b>{formatTry(o.totalAmount)}</b>
          </p>
        </div>
        <StatusBadge status={o.status} />
      </div>
      {action.error ? <p className="error">{action.error.message}</p> : null}

      <section className="panel-card">
        {ended ? (
          <div className={`ended ended--${o.status}`}>
            <Icon name={o.status === "cancelled" ? "x" : "refresh"} size={22} />
            <div>
              <strong>{o.status === "cancelled" ? "Sipariş iptal edildi" : "İade talebin alındı"}</strong>
              <p className="muted small">
                {o.status === "cancelled"
                  ? `${o.cancelReason ? `Neden: ${o.cancelReason}. ` : ""}Ödemen 3-5 iş günü içinde kartına iade edilir.`
                  : `Neden: ${o.returnReason}. Kargo kodun e-posta ile gönderilecek (demo).`}
              </p>
            </div>
          </div>
        ) : (
          <ol className="tracker">
            {FLOW.map(([s, label, icon], i) => (
              <li key={s} className={i < stepIndex ? "is-done" : i === stepIndex ? "is-on" : ""}>
                <span className="tracker__dot">
                  <Icon name={icon} size={18} />
                </span>
                <strong>{label}</strong>
                <small className="muted">{at(s) ? formatDate(at(s)) : i === 3 && o.estimatedDeliveryAt ? `Tahmini ${formatDay(o.estimatedDeliveryAt)}` : ""}</small>
              </li>
            ))}
          </ol>
        )}
        {o.carrier ? (
          <div className="shipinfo">
            <Icon name="truck" />
            <span>
              <b>{o.carrier}</b> · Takip no: <code>{o.trackingNumber}</code>
            </span>
            {o.status === "shipped" ? <span className="ok small">Tahmini teslim: {formatDay(o.estimatedDeliveryAt)}</span> : null}
          </div>
        ) : null}
        {o.demoNextAction === "DEMO_ADVANCE_FULFILLMENT" ? (
          <div className="demo-box">
            <span className="small">
              <b>Demo:</b> Lojistiği simüle et (hazırlanıyor → kargoda → teslim edildi)
            </span>
            <button type="button" className="btn btn-dark btn-sm" disabled={busy} onClick={() => action.mutate(() => api.orders.demoAdvanceFulfillment(token, oid))}>
              Sonraki adım <Icon name="chevronRight" size={14} />
            </button>
          </div>
        ) : null}
      </section>

      <div className="order-grid">
        <section className="panel-card">
          <h2>Ürünler</h2>
          <ul className="list-plain order-items">
            {o.items.map((it, i) => (
              <li key={`${it.productId}-${i}`}>
                <Link href={`/product/${it.productId}`}>
                  <img src={it.productImageUrl} alt="" width={72} height={72} />
                </Link>
                <span>
                  <Link href={`/product/${it.productId}`}>{it.productName}</Link>
                  <small className="muted">
                    {it.quantity} adet × {formatTry(it.unitPrice)}
                    {it.color ? ` · ${it.color}` : ""}
                    {it.size ? ` · Beden ${it.size}` : ""}
                  </small>
                  {o.status === "delivered" ? (
                    <Link href={`/product/${it.productId}#degerlendirmeler`} className="small">
                      Ürünü değerlendir
                    </Link>
                  ) : null}
                </span>
                <b>{formatTry(it.totalPrice)}</b>
              </li>
            ))}
          </ul>
        </section>

        <aside className="order-side">
          <section className="panel-card">
            <h2>Ödeme özeti</h2>
            <dl className="sumlist">
              <div>
                <dt>Ara toplam</dt>
                <dd>{formatTry(o.subtotal ?? o.totalAmount)}</dd>
              </div>
              {o.discountAmount ? (
                <div className="ok">
                  <dt>Kupon {o.couponCode ? `(${o.couponCode})` : ""}</dt>
                  <dd>−{formatTry(o.discountAmount)}</dd>
                </div>
              ) : null}
              <div>
                <dt>Kargo</dt>
                <dd>{o.shippingFee ? formatTry(o.shippingFee) : "Bedava"}</dd>
              </div>
              <div className="summary__total">
                <dt>Toplam</dt>
                <dd>{formatTry(o.totalAmount)}</dd>
              </div>
            </dl>
            {o.paymentMethod ? (
              <p className="muted small">
                <Icon name="card" size={14} /> {o.paymentMethod.cardNumber} · Tek çekim
              </p>
            ) : null}
          </section>
          {o.shippingAddress ? (
            <section className="panel-card">
              <h2>Teslimat adresi</h2>
              <p>
                <strong>{o.shippingAddress.title}</strong>
                <br />
                {o.shippingAddress.fullAddress}
                <br />
                {o.shippingAddress.district}/{o.shippingAddress.city}
              </p>
              {o.notes ? <p className="muted small">Not: {o.notes}</p> : null}
            </section>
          ) : null}

          {canCancel ? (
            <section className="panel-card">
              {confirming === "cancel" ? (
                <div className="form-grid">
                  <textarea className="input" rows={2} maxLength={500} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="İptal nedeni (isteğe bağlı)" />
                  <div className="row-gap">
                    <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => action.mutate(() => api.orders.cancel(token, oid, cancelReason.trim() || undefined))}>
                      İptali onayla
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(null)}>
                      Vazgeç
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirming("cancel")}>
                  Siparişi iptal et
                </button>
              )}
            </section>
          ) : null}

          {o.status === "delivered" ? (
            <section className="panel-card">
              {confirming === "return" ? (
                <div className="form-grid">
                  <textarea className="input" rows={3} maxLength={500} value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="İade nedeni (zorunlu)" />
                  <div className="row-gap">
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy || !returnReason.trim()} onClick={() => action.mutate(() => api.orders.returnRequest(token, oid, returnReason.trim()))}>
                      İade talebi oluştur
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(null)}>
                      Vazgeç
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirming("return")}>
                  <Icon name="refresh" size={16} /> İade talebi oluştur
                </button>
              )}
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
