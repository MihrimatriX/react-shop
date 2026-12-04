"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "../components/ui/Icon";
import { api, unwrap } from "../lib/api";
import { formatDate, formatTry, orderStatus } from "../lib/format";
import { useAuthStore } from "../store/authStore";

export function StatusBadge({ status }: { status: string }) {
  const s = orderStatus(status);
  return <span className={`status status--${s.tone}`}>{s.label}</span>;
}

const TABS: [string, string, (s: string) => boolean][] = [
  ["all", "Tümü", () => true],
  ["active", "Devam eden", (s) => ["pending", "processing", "shipped"].includes(s)],
  ["done", "Teslim edilen", (s) => s === "delivered"],
  ["closed", "İptal / iade", (s) => ["cancelled", "returnRequested"].includes(s)],
];

export function OrdersPage() {
  const token = useAuthStore((s) => s.user!.token);
  const [tab, setTab] = useState("all");
  const q = useQuery({
    queryKey: ["orders"],
    queryFn: () => api.orders.list(token).then(unwrap),
  });
  const filter = TABS.find((t) => t[0] === tab)![2];
  const list = q.data?.filter((o) => filter(o.status)) ?? [];

  return (
    <div className="container page narrow-wide">
      <h1 className="page-title">Siparişlerim</h1>
      <div className="seg" role="tablist">
        {TABS.map(([k, label, f]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "is-on" : ""} onClick={() => setTab(k)}>
            {label} <small>{q.data?.filter((o) => f(o.status)).length ?? ""}</small>
          </button>
        ))}
      </div>
      {q.isLoading ? <div className="skeleton skeleton--block" /> : null}
      {q.isError ? <p className="error">{q.error.message}</p> : null}
      {q.data && list.length === 0 ? (
        <div className="empty-state">
          <Icon name="box" size={40} />
          <h2>Bu listede sipariş yok</h2>
          <Link href="/shop" className="btn btn-primary">
            Alışverişe başla
          </Link>
        </div>
      ) : null}
      <ul className="list-plain order-list">
        {list.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/detail?id=${o.id}`} className="order-card">
              <div className="order-card__head">
                <span>
                  <strong>{o.orderNumber}</strong>
                  <small className="muted">{formatDate(o.createdAt)}</small>
                </span>
                <StatusBadge status={o.status} />
              </div>
              <div className="order-card__body">
                <div className="order-card__thumbs">
                  {o.items.slice(0, 4).map((it, i) => (
                    <img key={i} src={it.productImageUrl} alt="" width={56} height={56} />
                  ))}
                  {o.items.length > 4 ? <span>+{o.items.length - 4}</span> : null}
                </div>
                <span className="order-card__total">
                  <small className="muted">{o.items.reduce((a, i) => a + i.quantity, 0)} ürün</small>
                  <b>{formatTry(o.totalAmount)}</b>
                </span>
                <Icon name="chevronRight" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
