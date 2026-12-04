"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent, type MouseEvent } from "react";
import { ProductRail } from "../components/ProductRail";
import { RecentlyViewed } from "../components/RecentlyViewed";
import { Icon } from "../components/ui/Icon";
import { Stars } from "../components/ui/Stars";
import { api, unwrap } from "../lib/api";
import { formatCompact, formatDay, formatTry } from "../lib/format";
import { useAuthStore } from "../store/authStore";
import { useSetCart } from "../store/cartStore";
import { useFavoriteIds, useToggleFavorite } from "../store/favorites";
import { useLocal, useToast } from "../store/uiStore";
import type { Product } from "../types/api";

/** Renk varyantının görseli: 0. ve 1. görsel o renkte üretilir. */
function galleryFor(p: Product, colorIndex: number) {
  const imgs = p.images ?? (p.imageUrl ? [p.imageUrl] : []);
  if (colorIndex <= 0) return imgs;
  return imgs.map((src, i) => (i < 2 ? src.replace(/-(\d)\.svg$/, `-$1-c${colorIndex}.svg`) : src));
}

function deliveryDate(fast?: boolean) {
  const d = new Date();
  d.setDate(d.getDate() + (fast ? 1 : 3));
  return formatDay(d.toISOString());
}

export function ProductPage({ initial }: { initial: Product }) {
  const id = initial.id;
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();
  const setCart = useSetCart();
  const toast = useToast((s) => s.show);
  const favs = useFavoriteIds();
  const toggleFav = useToggleFavorite();
  const pushRecent = useLocal((s) => s.pushRecent);
  const compare = useLocal((s) => s.compare);
  const toggleCompare = useLocal((s) => s.toggleCompare);

  const [qty, setQty] = useState(1);
  const [colorIndex, setColorIndex] = useState(0);
  const [size, setSize] = useState<string>();
  const [sizeError, setSizeError] = useState(false);
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [tab, setTab] = useState<"desc" | "specs" | "reviews">("desc");

  useEffect(() => {
    pushRecent(id);
  }, [id, pushRecent]);

  // HTML sunucudan dolu gelir; stok build anında donduğu için mount'ta canlı veriyle tazelenir.
  const { data: p } = useQuery({
    queryKey: ["product", id],
    queryFn: () => api.products.one(id).then(unwrap),
    initialData: initial,
    initialDataUpdatedAt: 0,
  });
  const related = useQuery({ queryKey: ["related", id], queryFn: () => api.products.related(id).then(unwrap) });
  const together = useQuery({ queryKey: ["together", id], queryFn: () => api.products.together(id).then(unwrap) });

  const images = useMemo(() => galleryFor(p, colorIndex), [p, colorIndex]);
  const color = p.colors?.[colorIndex];
  const isFav = favs.data?.includes(id) ?? false;
  const inCompare = compare.includes(id);
  const discount = p.discount ?? 0;
  const inStock = p.unitInStock > 0;
  const lowStock = inStock && p.unitInStock < 10;
  const loginHref = `/login?from=${encodeURIComponent(pathname)}`;

  const addToCart = useMutation({
    mutationFn: (opts: { buyNow?: boolean }) =>
      api.cart.add(user!.token, id, qty, { color: color?.name, size }).then(unwrap).then((cart) => ({ cart, ...opts })),
    onSuccess: ({ cart, buyNow }) => {
      setCart(cart);
      if (buyNow) return router.push("/cart");
      toast({
        title: "Sepete eklendi",
        body: [p.productName, color?.name, size && `Beden ${size}`].filter(Boolean).join(" · "),
        image: images[0],
        href: "/cart",
        action: "Sepete git",
      });
    },
    onError: (e) => toast({ title: "Sepete eklenemedi", body: e.message, tone: "error" }),
  });

  function add(buyNow = false) {
    if (!user) return router.push(loginHref);
    if (p.sizes?.length && !size) {
      setSizeError(true);
      document.getElementById("beden")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    addToCart.mutate({ buyNow });
  }

  function onZoom(e: MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  }

  async function share() {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: p.productName, url });
      else {
        await navigator.clipboard.writeText(url);
        toast({ title: "Bağlantı kopyalandı" });
      }
    } catch {
      // Kullanıcı paylaşımı iptal etti
    }
  }

  const bump = (d: number) => setQty((q) => Math.max(1, Math.min(p.unitInStock, 10, q + d)));
  const bundle = together.data ?? [];
  const bundleTotal = p.price + bundle.reduce((a, x) => a + x.price, 0);

  return (
    <div className="container pdp">
      <nav className="breadcrumb" aria-label="Konum">
        <Link href="/">Anasayfa</Link>
        <Icon name="chevronRight" size={14} />
        <Link href={`/shop?categoryId=${p.categoryId}`}>{p.categoryName}</Link>
        <Icon name="chevronRight" size={14} />
        <Link href={`/shop?categoryId=${p.categoryId}&brands=${encodeURIComponent(p.brand ?? "")}`}>{p.brand}</Link>
      </nav>

      <div className="pdp__top">
        <div className="gallery">
          <div className="gallery__thumbs" role="tablist" aria-label="Ürün görselleri">
            {images.map((src, i) => (
              <button key={src} type="button" role="tab" aria-selected={i === active} className={i === active ? "is-on" : ""} onClick={() => setActive(i)} onMouseEnter={() => setActive(i)}>
                <img src={src} alt={`${p.productName} görsel ${i + 1}`} width={72} height={72} />
              </button>
            ))}
          </div>
          <div className="gallery__main" onMouseMove={onZoom} onMouseLeave={() => setZoom(null)}>
            <img src={images[active]} alt={p.productName} width={600} height={600} />
            {zoom ? (
              <div className="gallery__zoom" style={{ backgroundImage: `url("${images[active]}")`, backgroundPosition: `${zoom.x}% ${zoom.y}%` }} aria-hidden />
            ) : null}
            <span className="gallery__badges">
              {discount > 0 ? <span className="tag tag--flash">%{discount} indirim</span> : null}
              {p.isNew ? <span className="tag tag--new">Yeni</span> : null}
            </span>
            <div className="gallery__dots show-sm">
              {images.map((src, i) => (
                <button key={src} type="button" className={i === active ? "is-on" : ""} onClick={() => setActive(i)} aria-label={`Görsel ${i + 1}`} />
              ))}
            </div>
          </div>
        </div>

        <div className="buybox">
          <div className="buybox__head">
            <Link href={`/shop?brands=${encodeURIComponent(p.brand ?? "")}`} className="buybox__brand">
              {p.brand}
            </Link>
            <div className="buybox__tools">
              <button type="button" className={`icon-btn${inCompare ? " is-on" : ""}`} aria-pressed={inCompare} title="Karşılaştır" aria-label="Karşılaştırmaya ekle" onClick={() => {
                const r = toggleCompare(id);
                if (r === "full") toast({ title: "Karşılaştırma listesi dolu", body: "En fazla 4 ürün karşılaştırabilirsin.", href: "/compare", action: "Listeyi aç", tone: "error" });
                else if (r === "added") toast({ title: "Karşılaştırmaya eklendi", href: "/compare", action: "Karşılaştır" });
              }}>
                <Icon name="compare" size={18} />
              </button>
              <button type="button" className="icon-btn" onClick={share} title="Paylaş" aria-label="Paylaş">
                <Icon name="share" size={18} />
              </button>
            </div>
          </div>
          <h1 className="buybox__title">{p.brand && p.productName.startsWith(p.brand) ? p.productName.slice(p.brand.length + 1) : p.productName}</h1>

          <div className="buybox__meta">
            <a href="#degerlendirmeler" onClick={() => setTab("reviews")} className="buybox__rating">
              <b>{p.rating.toFixed(1)}</b> <Stars value={p.rating} /> <span>{p.reviewCount} değerlendirme</span>
            </a>
            <span className="muted">
              <Icon name="heart" size={14} /> {formatCompact(p.favoriteCount ?? 0)} favori
            </span>
            <span className="muted">
              <Icon name="bag" size={14} /> {formatCompact(p.soldCount ?? 0)}+ satıldı
            </span>
          </div>

          <div className="price-box">
            {discount > 0 ? (
              <div className="price-box__old">
                <s>{formatTry(p.unitPrice)}</s> <span className="tag tag--flash">%{discount}</span>
              </div>
            ) : null}
            <div className="price-box__now">{formatTry(p.price)}</div>
            {discount > 0 ? <div className="price-box__save">{formatTry(p.unitPrice - p.price)} kazancın var</div> : null}
            <div className="price-box__inst">
              Peşin fiyatına <b>3 taksit</b>: aylık {formatTry(p.price / 3)}
            </div>
          </div>

          {p.colors?.length ? (
            <div className="variant">
              <span className="variant__label">
                Renk: <b>{color?.name}</b>
              </span>
              <div className="swatches" role="radiogroup" aria-label="Renk">
                {p.colors.map((c, i) => (
                  <button key={c.name} type="button" role="radio" aria-checked={i === colorIndex} aria-label={c.name} title={c.name} className={i === colorIndex ? "is-on" : ""} onClick={() => { setColorIndex(i); setActive(0); }}>
                    <img src={galleryFor(p, i)[0]} alt="" width={56} height={56} />
                    <i style={{ background: c.hex }} />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {p.sizes?.length ? (
            <div className="variant" id="beden">
              <span className="variant__label">
                Beden: <b>{size ?? "Seçiniz"}</b>
                {sizeError && !size ? <span className="error small"> · Lütfen beden seçin</span> : null}
              </span>
              <div className={`sizes${sizeError && !size ? " is-error" : ""}`} role="radiogroup" aria-label="Beden">
                {p.sizes.map((s, i) => {
                  // Demo: bazı bedenler deterministik olarak tükenmiş görünür.
                  const out = !inStock || (p.id + i) % 7 === 0;
                  return (
                    <button key={s} type="button" role="radio" aria-checked={s === size} disabled={out} className={s === size ? "is-on" : ""} onClick={() => { setSize(s); setSizeError(false); }}>
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="buybox__actions">
            <div className="qty" role="group" aria-label="Adet">
              <button type="button" onClick={() => bump(-1)} disabled={!inStock || qty <= 1} aria-label="Azalt">
                <Icon name="minus" size={16} />
              </button>
              <span aria-live="polite">{qty}</span>
              <button type="button" onClick={() => bump(1)} disabled={!inStock || qty >= Math.min(p.unitInStock, 10)} aria-label="Artır">
                <Icon name="plus" size={16} />
              </button>
            </div>
            <button type="button" className="btn btn-primary btn-lg" disabled={!inStock || addToCart.isPending} onClick={() => add()}>
              <Icon name="cart" size={18} /> {!inStock ? "Tükendi" : addToCart.isPending ? "Ekleniyor…" : "Sepete ekle"}
            </button>
            <button type="button" className={`icon-btn icon-btn--lg${isFav ? " is-fav" : ""}`} onClick={() => toggleFav(id, !isFav)} aria-pressed={isFav} aria-label={isFav ? "Favorilerden çıkar" : "Favorilere ekle"}>
              <Icon name="heart" size={22} filled={isFav} />
            </button>
          </div>
          {inStock ? (
            <button type="button" className="btn btn-dark btn-block" disabled={addToCart.isPending} onClick={() => add(true)}>
              Hemen al
            </button>
          ) : null}
          {!user ? (
            <p className="muted small">
              Sepete eklemek için <Link href={loginHref}>giriş yap</Link> · demo hesap hazır.
            </p>
          ) : null}

          <ul className="delivery">
            <li>
              <Icon name="truck" />
              <span>
                {inStock ? (
                  <>
                    Tahmini teslimat: <b>{deliveryDate(p.fastDelivery)}</b>
                    {p.fastDelivery ? <small className="ok"> · 14:00&apos;e kadar siparişte</small> : null}
                  </>
                ) : (
                  "Stoğa girince haber verelim"
                )}
              </span>
            </li>
            <li>
              <Icon name="box" />
              <span>{p.freeShipping ? <b>Kargo bedava</b> : "250 ₺ üzeri alışverişte kargo bedava"}</span>
            </li>
            <li>
              <Icon name="refresh" />
              <span>14 gün içinde ücretsiz iade</span>
            </li>
            {lowStock ? (
              <li className="warn">
                <Icon name="clock" />
                <span>
                  Acele et, son <b>{p.unitInStock}</b> ürün!
                </span>
              </li>
            ) : null}
          </ul>

          {p.seller ? (
            <div className="seller">
              <div className="seller__avatar">{p.seller.name[0]}</div>
              <div>
                <strong>
                  {p.seller.name} {p.seller.official ? <span className="tag tag--dark">Resmi mağaza</span> : null}
                </strong>
                <span className="muted small">
                  {formatCompact(p.seller.followers)} takipçi · Satıcı puanı{" "}
                  <b className={p.seller.rating >= 9 ? "ok" : ""}>{p.seller.rating.toFixed(1)}</b>
                </span>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => toast({ title: `${p.seller!.name} takip edildi`, body: "Demo: yeni ürünlerden haberdar olacaksın." })}>
                Takip et
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {bundle.length ? (
        <section className="bundle">
          <h2 className="section-title">Birlikte iyi gider</h2>
          <div className="bundle__row">
            {[p, ...bundle].map((x, i) => (
              <span key={x.id} className="bundle__item">
                {i > 0 ? <span className="bundle__plus">+</span> : null}
                <Link href={`/product/${x.id}`}>
                  <img src={x.imageUrl} alt="" width={96} height={96} />
                  <span>{x.productName}</span>
                  <b>{formatTry(x.price)}</b>
                </Link>
              </span>
            ))}
            <div className="bundle__total">
              <span className="muted small">{bundle.length + 1} ürün toplamı</span>
              <b>{formatTry(bundleTotal)}</b>
              <span className="muted small">Ürün sayfalarından sepete ekleyebilirsin</span>
            </div>
          </div>
        </section>
      ) : null}

      <section className="tabs" id="degerlendirmeler">
        <div className="tabs__bar" role="tablist">
          {([["desc", "Ürün açıklaması"], ["specs", "Özellikler"], ["reviews", `Değerlendirmeler (${p.reviewCount})`]] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "is-on" : ""} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>
        <div className="tabs__panel" role="tabpanel">
          {tab === "desc" ? (
            <div className="prose">
              <p>{p.description}</p>
              <ul>
                <li>Ürün {p.seller?.name ?? "KapıdaMart"} tarafından gönderilir ve faturalıdır.</li>
                <li>Kampanya fiyatından satılmak üzere {p.unitInStock > 0 ? "stoklarımızda" : "yakında stoklarda"} bulunmaktadır.</li>
                <li>Bir siparişte en fazla 10 adet satın alınabilir.</li>
                <li>14 gün içinde koşulsuz iade hakkınız vardır.</li>
              </ul>
            </div>
          ) : tab === "specs" ? (
            <table className="specs">
              <tbody>
                {p.specs?.map((s) => (
                  <tr key={s.label}>
                    <th>{s.label}</th>
                    <td>{s.value}</td>
                  </tr>
                ))}
                {p.colors?.length ? (
                  <tr>
                    <th>Renk seçenekleri</th>
                    <td>{p.colors.map((c) => c.name).join(", ")}</td>
                  </tr>
                ) : null}
                {p.sizes?.length ? (
                  <tr>
                    <th>Beden aralığı</th>
                    <td>
                      {p.sizes[0]} – {p.sizes[p.sizes.length - 1]}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          ) : (
            <Reviews product={p} loginHref={loginHref} />
          )}
        </div>
      </section>

      {related.data?.length ? (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Benzer ürünler</h2>
            <Link href={`/shop?categoryId=${p.categoryId}`} className="section-link">
              {p.categoryName} <Icon name="chevronRight" size={16} />
            </Link>
          </div>
          <ProductRail products={related.data} />
        </section>
      ) : null}

      <RecentlyViewed exclude={id} />

      {/* Mobilde fiyat ve sepete ekle düğmesi ekranın altına sabitlenir. */}
      <div className="buybar show-sm">
        <div>
          {discount > 0 ? <s className="muted small">{formatTry(p.unitPrice)}</s> : null}
          <b>{formatTry(p.price)}</b>
        </div>
        <button type="button" className="btn btn-primary" disabled={!inStock || addToCart.isPending} onClick={() => add()}>
          {inStock ? "Sepete ekle" : "Tükendi"}
        </button>
      </div>
    </div>
  );
}

function Reviews({ product: p, loginHref }: { product: Product; loginHref: string }) {
  const id = p.id;
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [rating, setRating] = useState(5);
  const [sort, setSort] = useState<"new" | "helpful" | "high" | "low">("helpful");
  const [only, setOnly] = useState<number | null>(null);
  const [helped, setHelped] = useState<number[]>([]);

  const reviews = useQuery({ queryKey: ["reviews", id], queryFn: () => api.reviews.byProduct(id).then(unwrap) });
  const summary = useQuery({ queryKey: ["reviewSummary", id], queryFn: () => api.reviews.summary(id).then(unwrap) });

  const post = useMutation({
    mutationFn: (body: { title?: string; comment?: string }) => api.reviews.create(user!.token, { productId: id, rating, ...body }).then(unwrap),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["reviews", id] });
      void qc.invalidateQueries({ queryKey: ["reviewSummary", id] });
      void qc.invalidateQueries({ queryKey: ["product", id] });
    },
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    post.mutate(
      { title: String(fd.get("title") || "") || undefined, comment: String(fd.get("comment") || "") || undefined },
      { onSuccess: () => form.reset() },
    );
  }

  const s = summary.data;
  const total = s?.totalReviews ?? p.reviewCount;
  const list = [...(reviews.data ?? [])]
    .filter((r) => only == null || r.rating === only)
    .sort((a, b) =>
      sort === "helpful" ? (b.helpful ?? 0) - (a.helpful ?? 0)
      : sort === "high" ? b.rating - a.rating
      : sort === "low" ? a.rating - b.rating
      : (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
    );

  return (
    <div className="reviews">
      <aside className="reviews__summary">
        <div className="reviews__score">
          <b>{(s?.averageRating ?? p.rating).toFixed(1)}</b>
          <Stars value={s?.averageRating ?? p.rating} size={18} />
          <span className="muted small">{total} değerlendirme</span>
        </div>
        <div className="reviews__bars">
          {[5, 4, 3, 2, 1].map((n, i) => {
            const c = s?.distribution?.[i] ?? 0;
            return (
              <button key={n} type="button" className={only === n ? "is-on" : ""} onClick={() => setOnly(only === n ? null : n)} aria-pressed={only === n}>
                <span>{n} ★</span>
                <span className="bar">
                  <i style={{ width: `${total ? (c / total) * 100 : 0}%` }} />
                </span>
                <span className="muted">{c}</span>
              </button>
            );
          })}
        </div>
        {user ? (
          <form className="review-form" onSubmit={onSubmit}>
            <strong>Ürünü değerlendir</strong>
            <div className="rate-input" role="radiogroup" aria-label="Puan">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={n === rating} className={n <= rating ? "is-on" : ""} onClick={() => setRating(n)} aria-label={`${n} yıldız`}>
                  ★
                </button>
              ))}
            </div>
            <input className="input" name="title" placeholder="Başlık (isteğe bağlı)" maxLength={120} />
            <textarea className="input" name="comment" placeholder="Ürün hakkındaki düşüncelerin" rows={3} maxLength={1000} />
            <button type="submit" className="btn btn-primary" disabled={post.isPending}>
              {post.isPending ? "Gönderiliyor…" : "Yorumu gönder"}
            </button>
            {post.isError ? <p className="error">{post.error.message}</p> : null}
            {post.isSuccess ? <p className="success small">Teşekkürler, yorumun yayında.</p> : null}
          </form>
        ) : (
          <p className="muted small">
            Yorum yazmak için <Link href={loginHref}>giriş yap</Link>.
          </p>
        )}
      </aside>

      <div>
        <div className="reviews__tools">
          <span className="muted small">{only ? `${only} yıldızlı ${list.length} yorum` : `${list.length} yorum`}</span>
          <select className="input input--sm" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Yorum sıralaması">
            <option value="helpful">En faydalı</option>
            <option value="new">En yeni</option>
            <option value="high">En yüksek puan</option>
            <option value="low">En düşük puan</option>
          </select>
        </div>
        {reviews.isLoading ? (
          <p className="muted">Yorumlar yükleniyor…</p>
        ) : (
          <ul className="list-plain review-list">
            {list.map((rv) => (
              <li key={rv.id} className="review">
                <div className="review__head">
                  <Stars value={rv.rating} size={13} />
                  <span className="review__user">{rv.userName}</span>
                  <span className="muted small">{rv.createdAt ? new Date(rv.createdAt).toLocaleDateString("tr-TR") : ""}</span>
                </div>
                {rv.title ? <strong>{rv.title}</strong> : null}
                {rv.comment ? <p>{rv.comment}</p> : null}
                <div className="review__foot">
                  {rv.verified ? (
                    <span className="ok small">
                      <Icon name="check" size={13} /> Onaylı alıcı
                    </span>
                  ) : null}
                  {rv.variant ? <span className="muted small">{rv.variant}</span> : null}
                  <button type="button" className={`link-btn small${helped.includes(rv.id) ? " is-on" : ""}`} disabled={helped.includes(rv.id)} onClick={() => setHelped((h) => [...h, rv.id])}>
                    Faydalı ({(rv.helpful ?? 0) + (helped.includes(rv.id) ? 1 : 0)})
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
