"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, unwrap } from "../../lib/api";
import { formatTry } from "../../lib/format";
import { useAuthStore } from "../../store/authStore";
import { useToast } from "../../store/uiStore";
import type { Product } from "../../types/api";

export function AdminProducts() {
  const sp = useSearchParams();
  const router = useRouter();
  const term = sp.get("q") ?? "";
  const page = Number(sp.get("page")) || 1;
  const params = new URLSearchParams({ pageNumber: String(page), pageSize: "20", sortBy: "id", sortOrder: "asc" });
  if (term) params.set("searchTerm", term);
  const token = useAuthStore((s) => s.user!.token);
  const q = useQuery({ queryKey: ["admin", "products", params.toString()], queryFn: () => api.admin.products(token, params).then(unwrap), placeholderData: (p) => p });

  function onSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    router.push(v ? `/admin/products?q=${encodeURIComponent(v)}` : "/admin/products");
  }

  return (
    <>
      <div className="shop__head">
        <h1 className="page-title">Ürünler</h1>
        <form onSubmit={onSearch} className="inline-search" key={term}>
          <input className="input" name="q" type="search" defaultValue={term} placeholder="Ürün veya marka ara" aria-label="Ürün ara" />
          <button type="submit" className="btn btn-primary btn-sm">
            Ara
          </button>
        </form>
      </div>
      <p className="muted small">Fiyat, indirim ve stok değişiklikleri vitrine anında yansır. Pasif ürünler mağazada listelenmez.</p>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Ürün</th>
              <th>Liste fiyatı</th>
              <th>İndirim %</th>
              <th>Satış fiyatı</th>
              <th>Stok</th>
              <th>Durum</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {q.data?.content.map((p) => (
              <Row key={p.id} p={p} />
            ))}
          </tbody>
        </table>
      </div>
      {q.data && q.data.totalPages > 1 ? (
        <div className="pager">
          <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => router.push(`/admin/products?${new URLSearchParams({ ...(term ? { q: term } : {}), page: String(page - 1) })}`)}>
            Önceki
          </button>
          <span className="muted small">
            {page} / {q.data.totalPages}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={page >= q.data.totalPages} onClick={() => router.push(`/admin/products?${new URLSearchParams({ ...(term ? { q: term } : {}), page: String(page + 1) })}`)}>
            Sonraki
          </button>
        </div>
      ) : null}
    </>
  );
}

function Row({ p }: { p: Product }) {
  const token = useAuthStore((s) => s.user!.token);
  const qc = useQueryClient();
  const toast = useToast((s) => s.show);
  const [draft, setDraft] = useState({ unitPrice: String(p.unitPrice), discount: String(p.discount ?? 0), unitInStock: String(p.unitInStock) });
  const dirty = draft.unitPrice !== String(p.unitPrice) || draft.discount !== String(p.discount ?? 0) || draft.unitInStock !== String(p.unitInStock);

  const save = useMutation({
    mutationFn: (body: Parameters<typeof api.admin.updateProduct>[2]) => api.admin.updateProduct(token, p.id, body).then(unwrap),
    onSuccess: (np) => {
      void qc.invalidateQueries({ queryKey: ["admin"] });
      void qc.invalidateQueries({ queryKey: ["product", p.id] });
      void qc.invalidateQueries({ queryKey: ["products"] });
      setDraft({ unitPrice: String(np.unitPrice), discount: String(np.discount ?? 0), unitInStock: String(np.unitInStock) });
      toast({ title: "Ürün güncellendi", body: np.productName });
    },
    onError: (e) => toast({ title: "Kaydedilemedi", body: e.message, tone: "error" }),
  });

  const preview = Math.round(Number(draft.unitPrice) * (100 - Number(draft.discount))) / 100;

  return (
    <tr className={p.isActive === false ? "is-muted" : ""}>
      <td>
        <span className="prodcell">
          <img src={p.imageUrl} alt="" width={40} height={40} />
          <span>
            {p.productName}
            <small className="muted block">
              #{p.id} · {p.categoryName}
            </small>
          </span>
        </span>
      </td>
      <td>
        <input className="input input--sm" type="number" min={0} step="0.01" value={draft.unitPrice} onChange={(e) => setDraft({ ...draft, unitPrice: e.target.value })} aria-label="Liste fiyatı" />
      </td>
      <td>
        <input className="input input--sm input--xs" type="number" min={0} max={90} value={draft.discount} onChange={(e) => setDraft({ ...draft, discount: e.target.value })} aria-label="İndirim yüzdesi" />
      </td>
      <td className="nowrap">{Number.isFinite(preview) ? formatTry(preview) : "—"}</td>
      <td>
        <input className={`input input--sm input--xs${Number(draft.unitInStock) < 10 ? " is-warn" : ""}`} type="number" min={0} value={draft.unitInStock} onChange={(e) => setDraft({ ...draft, unitInStock: e.target.value })} aria-label="Stok" />
      </td>
      <td>
        <label className="switch">
          <input type="checkbox" checked={p.isActive !== false} disabled={save.isPending} onChange={(e) => save.mutate({ isActive: e.target.checked })} />
          <span className="switch__ui" aria-hidden />
          <span className="small">{p.isActive === false ? "Pasif" : "Satışta"}</span>
        </label>
      </td>
      <td>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!dirty || save.isPending}
          onClick={() => save.mutate({ unitPrice: Number(draft.unitPrice), discount: Number(draft.discount), unitInStock: Number(draft.unitInStock) })}
        >
          Kaydet
        </button>
      </td>
    </tr>
  );
}
