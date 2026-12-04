"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { api, unwrap } from "../../lib/api";
import { formatTry, formatTryShort, orderStatus } from "../../lib/format";
import { useAuthStore } from "../../store/authStore";
import type { AdminStats } from "../../types/api";

export function AdminDashboard() {
  const token = useAuthStore((s) => s.user!.token);
  const q = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.admin.stats(token).then(unwrap) });
  const s = q.data;
  if (q.isError) return <p className="error">{q.error.message}</p>;
  if (!s) return <div className="skeleton skeleton--block" />;

  const last7 = s.daily.slice(-7).reduce((a, d) => a + d.revenue, 0);
  const prev7 = s.daily.slice(-14, -7).reduce((a, d) => a + d.revenue, 0);
  const trend = prev7 ? ((last7 - prev7) / prev7) * 100 : 0;

  return (
    <>
      <h1 className="page-title">Genel bakış</h1>
      <div className="kpis">
        <Kpi label="Toplam ciro" value={formatTryShort(s.revenue)} sub={`Son 7 gün ${formatTryShort(last7)} (${trend >= 0 ? "+" : ""}${trend.toFixed(0)}%)`} tone={trend >= 0 ? "ok" : "danger"} />
        <Kpi label="Sipariş" value={s.orderCount.toLocaleString("tr-TR")} sub="İptaller dahil" />
        <Kpi label="Ortalama sepet" value={formatTryShort(s.avgBasket)} sub="İptal hariç" />
        <Kpi label="Müşteri" value={s.customerCount.toLocaleString("tr-TR")} sub="Sipariş veren" />
      </div>

      <div className="admin-grid">
        <section className="panel-card">
          <h2>Son 30 gün ciro</h2>
          <RevenueChart daily={s.daily} />
        </section>
        <section className="panel-card">
          <h2>Sipariş durumları</h2>
          <ul className="list-plain statusbars">
            {s.byStatus
              .sort((a, b) => b.count - a.count)
              .map((b) => {
                const st = orderStatus(b.status);
                return (
                  <li key={b.status}>
                    <span>{st.label}</span>
                    <span className="bar">
                      <i className={`tone-${st.tone}`} style={{ width: `${(b.count / s.orderCount) * 100}%` }} />
                    </span>
                    <b>{b.count}</b>
                  </li>
                );
              })}
          </ul>
          <Link href="/admin/orders" className="section-link">
            Siparişleri yönet
          </Link>
        </section>
      </div>

      <div className="admin-grid">
        <section className="panel-card">
          <h2>En çok kazandıran ürünler</h2>
          <ul className="list-plain rank">
            {s.topProducts.map((p, i) => (
              <li key={p.productId}>
                <span className="rank__n">{i + 1}</span>
                <img src={p.imageUrl} alt="" width={40} height={40} />
                <Link href={`/product/${p.productId}`}>{p.productName}</Link>
                <span className="muted small">{p.quantity} adet</span>
                <b>{formatTry(p.revenue)}</b>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel-card">
          <h2>Stoğu azalanlar</h2>
          <ul className="list-plain rank">
            {s.lowStock.map((p) => (
              <li key={p.id}>
                <img src={p.imageUrl} alt="" width={40} height={40} />
                <Link href={`/admin/products?q=${encodeURIComponent(p.productName)}`}>{p.productName}</Link>
                <b className={p.unitInStock === 0 ? "error" : "warn"}>{p.unitInStock === 0 ? "Tükendi" : `${p.unitInStock} adet`}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "ok" | "danger" }) {
  return (
    <div className="kpi">
      <span className="muted small">{label}</span>
      <b>{value}</b>
      {sub ? <small className={tone ?? "muted"}>{sub}</small> : null}
    </div>
  );
}

/** Bağımlılıksız SVG çubuk grafik; üzerine gelince o günün değeri gösterilir. */
function RevenueChart({ daily }: { daily: AdminStats["daily"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = 220;
  const pad = 28;
  const max = Math.max(1, ...daily.map((d) => d.revenue));
  const bw = (W - pad) / daily.length;
  const d = hover != null ? daily[hover] : null;
  return (
    <div className="chart">
      <div className="chart__tip" aria-live="polite">
        {d ? (
          <>
            <b>{formatTry(d.revenue)}</b> · {d.orders} sipariş · {new Date(d.date).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}
          </>
        ) : (
          <span className="muted">Bir güne gelerek ayrıntıyı gör</span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Son 30 günün günlük cirosu">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={pad} x2={W} y1={H - 20 - (H - 30) * f} y2={H - 20 - (H - 30) * f} className="chart__grid" />
            <text x={0} y={H - 16 - (H - 30) * f} className="chart__axis">
              {Math.round((max * f) / 1000)}B
            </text>
          </g>
        ))}
        {daily.map((x, i) => {
          const h = ((H - 30) * x.revenue) / max;
          return (
            <g key={x.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad + i * bw} y={0} width={bw} height={H} fill="transparent" />
              <rect x={pad + i * bw + 2} y={H - 20 - h} width={bw - 4} height={Math.max(h, 1)} rx={3} className={`chart__bar${hover === i ? " is-on" : ""}`} />
              {i % 5 === 0 ? (
                <text x={pad + i * bw + bw / 2} y={H - 4} textAnchor="middle" className="chart__axis">
                  {new Date(x.date).getDate()}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
