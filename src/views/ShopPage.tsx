"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ProductCard } from "../components/ProductCard";
import { Icon } from "../components/ui/Icon";
import { api, unwrap } from "../lib/api";
import { formatTry } from "../lib/format";
import type { Category } from "../types/api";

const SORTS = [
  ["id:asc", "Önerilen"],
  ["bestseller:desc", "En çok satan"],
  ["rating:desc", "En yüksek puan"],
  ["newest:desc", "En yeniler"],
  ["price:asc", "En düşük fiyat"],
  ["price:desc", "En yüksek fiyat"],
  ["discount:desc", "En yüksek indirim"],
];

/** URL'deki filtre anahtarı → API parametresi */
const PASS = ["categoryId", "minPrice", "maxPrice", "brands", "minRating", "inStock", "discounted", "fastDelivery", "freeShipping"];
const TOGGLES: [string, string][] = [
  ["inStock", "Stokta olanlar"],
  ["discounted", "İndirimli ürünler"],
  ["fastDelivery", "Yarın kapında"],
  ["freeShipping", "Kargo bedava"],
];
const PAGE_SIZE = 24;

export function ShopPage({ categories }: { categories: Category[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const page = Number(sp.get("page")) || 1;
  const categoryId = sp.get("categoryId") ?? "";
  const searchTerm = sp.get("q") ?? "";
  const brands = (sp.get("brands") ?? "").split(",").filter(Boolean);
  const sort = `${sp.get("sortBy") || "id"}:${sp.get("sortOrder") || "asc"}`;

  const params = new URLSearchParams({
    pageNumber: String(page),
    pageSize: String(PAGE_SIZE),
    sortBy: sort.split(":")[0],
    sortOrder: sort.split(":")[1],
  });
  for (const k of PASS) {
    const v = sp.get(k);
    if (v) params.set(k, v);
  }
  if (searchTerm) params.set("searchTerm", searchTerm);

  const products = useQuery({
    queryKey: ["products", params.toString()],
    queryFn: () => api.products.page(params).then(unwrap),
    placeholderData: (prev) => prev,
  });

  /** Verilen alanları URL'e yazar (boş değer siler); sayfa dışındaki her değişiklik 1. sayfaya döner. */
  function update(patch: Record<string, string>) {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in patch)) next.delete("page");
    router.push(`/shop?${next}`, { scroll: "page" in patch });
  }

  function onPrice(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    update({ minPrice: String(fd.get("minPrice") ?? ""), maxPrice: String(fd.get("maxPrice") ?? "") });
  }

  const toggleBrand = (b: string) =>
    update({ brands: (brands.includes(b) ? brands.filter((x) => x !== b) : [...brands, b]).join(",") });

  const cat = categories.find((c) => String(c.id) === categoryId);
  const data = products.data;

  // Etkin filtreler: tek tıkla kaldırılabilen çipler
  const chips: { label: string; clear: Record<string, string> }[] = [
    ...(cat ? [{ label: cat.categoryName, clear: { categoryId: "" } }] : []),
    ...(searchTerm ? [{ label: `“${searchTerm}”`, clear: { q: "" } }] : []),
    ...brands.map((b) => ({ label: b, clear: { brands: brands.filter((x) => x !== b).join(",") } })),
    ...(sp.get("minPrice") || sp.get("maxPrice")
      ? [{ label: `${sp.get("minPrice") || 0} ₺ – ${sp.get("maxPrice") || "∞"} ₺`, clear: { minPrice: "", maxPrice: "" } }]
      : []),
    ...(sp.get("minRating") ? [{ label: `${sp.get("minRating")}+ yıldız`, clear: { minRating: "" } }] : []),
    ...TOGGLES.filter(([k]) => sp.get(k)).map(([k, label]) => ({ label, clear: { [k]: "" } })),
  ];

  const title = searchTerm ? `“${searchTerm}” için sonuçlar` : cat?.categoryName || (brands.length === 1 ? brands[0] : "Tüm ürünler");

  return (
    <div className="container page shop">
      <nav className="breadcrumb" aria-label="Konum">
        <Link href="/">Anasayfa</Link>
        <Icon name="chevronRight" size={14} />
        <Link href="/shop">Ürünler</Link>
        {cat ? (
          <>
            <Icon name="chevronRight" size={14} />
            <span>{cat.categoryName}</span>
          </>
        ) : null}
      </nav>

      <div className="shop__head">
        <div>
          <h1 className="page-title">{title}</h1>
          {data ? <p className="muted">{data.totalElements.toLocaleString("tr-TR")} ürün listeleniyor</p> : <p className="muted">&nbsp;</p>}
        </div>
        <div className="shop__tools">
          <button type="button" className="btn btn-ghost show-md" onClick={() => setDrawer(true)}>
            <Icon name="filter" size={16} /> Filtrele{chips.length ? ` (${chips.length})` : ""}
          </button>
          <label className="select">
            <span className="sr-only">Sıralama</span>
            <select
              className="input"
              value={sort}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(":");
                update({ sortBy, sortOrder });
              }}
            >
              {SORTS.map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {!cat && !searchTerm ? (
        <div className="shop__cats">
          {categories.map((c) => (
            <button key={c.id} type="button" className="chip" onClick={() => update({ categoryId: String(c.id) })}>
              <span aria-hidden>{c.icon}</span> {c.categoryName}
            </button>
          ))}
        </div>
      ) : null}

      {chips.length ? (
        <div className="active-filters">
          {chips.map((c) => (
            <button key={c.label} type="button" className="chip chip--on" onClick={() => update(c.clear)}>
              {c.label} <Icon name="x" size={14} />
            </button>
          ))}
          <button type="button" className="link-btn" onClick={() => router.push("/shop")}>
            Tümünü temizle
          </button>
        </div>
      ) : null}

      <div className="shop__layout">
        <aside className={`filters${drawer ? " is-open" : ""}`} aria-label="Filtreler">
          <div className="filters__head show-md">
            <strong>Filtreler</strong>
            <button type="button" className="icon-btn" onClick={() => setDrawer(false)} aria-label="Kapat">
              <Icon name="x" />
            </button>
          </div>

          <details open className="facet">
            <summary>Kategori</summary>
            <div className="facet__list">
              <button type="button" className={!categoryId ? "is-on" : ""} onClick={() => update({ categoryId: "" })}>
                Tüm kategoriler
              </button>
              {categories.map((c) => (
                <button key={c.id} type="button" className={String(c.id) === categoryId ? "is-on" : ""} onClick={() => update({ categoryId: String(c.id) })}>
                  {c.categoryName}
                </button>
              ))}
            </div>
          </details>

          <details open className="facet">
            <summary>Marka</summary>
            <div className="facet__list facet__list--scroll">
              {data?.facets.brands.map((b) => (
                <label key={b.name} className="check">
                  <input type="checkbox" checked={brands.includes(b.name)} onChange={() => toggleBrand(b.name)} />
                  <span>{b.name}</span>
                  <small>{b.count}</small>
                </label>
              ))}
            </div>
          </details>

          <details open className="facet">
            <summary>Fiyat</summary>
            <form key={`${sp.get("minPrice")}-${sp.get("maxPrice")}`} className="facet__price" onSubmit={onPrice}>
              <input className="input" name="minPrice" type="number" min={0} inputMode="numeric" placeholder={data ? `En az ${data.facets.minPrice}` : "En az"} defaultValue={sp.get("minPrice") ?? ""} aria-label="En düşük fiyat" />
              <span>–</span>
              <input className="input" name="maxPrice" type="number" min={0} inputMode="numeric" placeholder={data ? `En çok ${data.facets.maxPrice}` : "En çok"} defaultValue={sp.get("maxPrice") ?? ""} aria-label="En yüksek fiyat" />
              <button type="submit" className="btn btn-primary btn-sm" aria-label="Fiyatı uygula">
                <Icon name="search" size={16} />
              </button>
            </form>
            <div className="chips">
              {[[0, 250], [250, 1000], [1000, 5000], [5000, 0]].map(([a, b]) => (
                <button key={`${a}-${b}`} type="button" className="chip chip--sm" onClick={() => update({ minPrice: a ? String(a) : "", maxPrice: b ? String(b) : "" })}>
                  {b ? `${a ? formatTry(a).replace(",00", "") + " – " : ""}${formatTry(b).replace(",00", "")}${a ? "" : " altı"}` : `${formatTry(a).replace(",00", "")} üzeri`}
                </button>
              ))}
            </div>
          </details>

          <details open className="facet">
            <summary>Puan</summary>
            <div className="facet__list">
              {[4, 3].map((r) => (
                <label key={r} className="check">
                  <input type="radio" name="minRating" checked={sp.get("minRating") === String(r)} onChange={() => update({ minRating: String(r) })} />
                  <span>
                    <span className="stars-inline">{"★".repeat(r)}</span> {r} yıldız ve üzeri
                  </span>
                </label>
              ))}
            </div>
          </details>

          <details open className="facet">
            <summary>Teslimat ve fırsatlar</summary>
            <div className="facet__list">
              {TOGGLES.map(([k, label]) => (
                <label key={k} className="switch">
                  <input type="checkbox" checked={sp.get(k) === "true"} onChange={(e) => update({ [k]: e.target.checked ? "true" : "" })} />
                  <span className="switch__ui" aria-hidden />
                  {label}
                </label>
              ))}
            </div>
          </details>

          <button type="button" className="btn btn-primary btn-block show-md" onClick={() => setDrawer(false)}>
            {data ? `${data.totalElements} ürünü göster` : "Uygula"}
          </button>
        </aside>
        {drawer ? <div className="scrim show-md" onClick={() => setDrawer(false)} /> : null}

        <div className={products.isFetching && data ? "is-loading" : ""}>
          {products.isError ? (
            <p className="error">{products.error.message}</p>
          ) : !data ? (
            <div className="grid-products">
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="skeleton-card">
                  <div className="skeleton skeleton--img" />
                  <div className="skeleton skeleton--line" />
                  <div className="skeleton skeleton--line short" />
                </div>
              ))}
            </div>
          ) : data.content.length === 0 ? (
            <div className="empty-state">
              <Icon name="search" size={40} />
              <h2>Aramana uygun ürün bulamadık</h2>
              <p className="muted">Filtreleri azaltmayı veya farklı bir kelimeyle aramayı dene.</p>
              <button type="button" className="btn btn-primary" onClick={() => router.push("/shop")}>
                Filtreleri temizle
              </button>
            </div>
          ) : (
            <>
              <div className="grid-products">
                {data.content.map((p, i) => (
                  <ProductCard key={p.id} product={p} priority={i < 4} />
                ))}
              </div>
              <Pager page={page} total={data.totalPages} onGo={(n) => update({ page: String(n) })} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Pager({ page, total, onGo }: { page: number; total: number; onGo: (n: number) => void }) {
  if (total <= 1) return null;
  // 1 … 4 5 [6] 7 8 … 17
  const nums = [...new Set([1, total, page - 2, page - 1, page, page + 1, page + 2])].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  return (
    <nav className="pager" aria-label="Sayfalar">
      <button type="button" className="pager__btn" disabled={page <= 1} onClick={() => onGo(page - 1)} aria-label="Önceki sayfa">
        <Icon name="chevronLeft" size={18} />
      </button>
      {nums.map((n, i) => (
        <span key={n} className="pager__group">
          {i > 0 && n - nums[i - 1] > 1 ? <span className="pager__gap">…</span> : null}
          <button type="button" className={`pager__btn${n === page ? " is-on" : ""}`} aria-current={n === page ? "page" : undefined} onClick={() => onGo(n)}>
            {n}
          </button>
        </span>
      ))}
      <button type="button" className="pager__btn" disabled={page >= total} onClick={() => onGo(page + 1)} aria-label="Sonraki sayfa">
        <Icon name="chevronRight" size={18} />
      </button>
    </nav>
  );
}
