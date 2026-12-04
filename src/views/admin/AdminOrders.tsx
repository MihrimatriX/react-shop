"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, unwrap } from "../../lib/api";
import { formatDate, formatTry } from "../../lib/format";
import { useAuthStore } from "../../store/authStore";
import { useToast } from "../../store/uiStore";
import { StatusBadge } from "../OrdersPage";

const FILTERS = [
  ["", "Tümü"],
  ["pending", "Yeni"],
  ["processing", "Hazırlanıyor"],
  ["shipped", "Kargoda"],
  ["delivered", "Teslim edildi"],
  ["cancelled", "İptal"],
  ["returnRequested", "İade"],
];
const NEXT: Record<string, string> = { pending: "Hazırlamaya al", processing: "Kargoya ver", shipped: "Teslim edildi" };

export function AdminOrders() {
  const token = useAuthStore((s) => s.user!.token);
  const qc = useQueryClient();
  const toast = useToast((s) => s.show);
  const [status, setStatus] = useState("");
  const q = useQuery({ queryKey: ["admin", "orders", status], queryFn: () => api.admin.orders(token, status || undefined).then(unwrap) });
  const advance = useMutation({
    mutationFn: (id: number) => api.admin.advance(token, id).then(unwrap),
    onSuccess: (o) => {
      void qc.invalidateQueries({ queryKey: ["admin"] });
      toast({ title: `${o.orderNumber} güncellendi` });
    },
    onError: (e) => toast({ title: "Güncellenemedi", body: e.message, tone: "error" }),
  });

  return (
    <>
      <h1 className="page-title">Siparişler</h1>
      <div className="seg">
        {FILTERS.map(([k, label]) => (
          <button key={k} type="button" className={status === k ? "is-on" : ""} onClick={() => setStatus(k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Sipariş</th>
              <th>Müşteri</th>
              <th>Tarih</th>
              <th>Ürünler</th>
              <th>Tutar</th>
              <th>Durum</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {q.data?.map((o) => (
              <tr key={o.id}>
                <td>
                  <b>{o.orderNumber}</b>
                </td>
                <td>
                  {o.customerName}
                  <small className="muted block">{o.shippingAddress?.city}</small>
                </td>
                <td className="nowrap">{formatDate(o.createdAt)}</td>
                <td>
                  <span className="thumbs">
                    {o.items.slice(0, 3).map((it, i) => (
                      <img key={i} src={it.productImageUrl} alt={it.productName} title={it.productName} width={32} height={32} />
                    ))}
                  </span>
                </td>
                <td className="nowrap">
                  <b>{formatTry(o.totalAmount)}</b>
                </td>
                <td>
                  <StatusBadge status={o.status} />
                </td>
                <td>
                  {NEXT[o.status] ? (
                    <button type="button" className="btn btn-ghost btn-sm nowrap" disabled={advance.isPending} onClick={() => advance.mutate(o.id)}>
                      {NEXT[o.status]}
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {q.data?.length === 0 ? <p className="muted">Bu durumda sipariş yok.</p> : null}
      </div>
    </>
  );
}
