import Link from "next/link";
import { Countdown } from "../components/Countdown";
import { HeroSlider } from "../components/HeroSlider";
import { NewsletterForm } from "../components/NewsletterForm";
import { ProductCard } from "../components/ProductCard";
import { ProductRail } from "../components/ProductRail";
import { RecentlyViewed } from "../components/RecentlyViewed";
import { Icon } from "../components/ui/Icon";
import { db } from "../server/store";

const FLASH = "/shop?sortBy=discount&sortOrder=desc";

const BRANDS = ["Apple", "Samsung", "Nike", "Adidas", "Philips", "Sony", "LEGO", "Karaca", "L'Oréal", "Bosch", "Yamaha", "Mavi"];

export function HomePage() {
  const campaigns = db.campaigns();
  const categories = db.categories();
  const flash = db.discounted().slice(0, 12);
  const best = db.bestsellers().slice(0, 16);
  const fresh = db.newArrivals().slice(0, 16);
  const picks = db.featured().slice(0, 10);

  return (
    <div className="home">
      <div className="container">
        <div className="home__top">
          <HeroSlider slides={campaigns.slice(0, 5)} />
          <aside className="home__side">
            <Link href="/shop?categoryId=9" className="promo-tile" style={{ background: "#1e3a8a", ["--tile" as string]: "#1e3a8a" }}>
              <span>
                <small>Telefon günleri</small>
                <strong>Akıllı saatlerde %12&apos;ye varan indirim</strong>
              </span>
              <img src={campaigns[6]?.imageUrl} alt="" />
            </Link>
            <Link href="/shop?categoryId=15" className="promo-tile" style={{ background: "#166534", ["--tile" as string]: "#166534" }}>
              <span>
                <small>Süpermarket</small>
                <strong>250 ₺ üzeri kargo bedava</strong>
              </span>
              <img src={campaigns[4]?.imageUrl} alt="" />
            </Link>
          </aside>
        </div>

        <ul className="trust" aria-label="Alışveriş avantajları">
          <li>
            <Icon name="truck" /> <span><b>Yarın kapında</b> 14:00&apos;e kadar sipariş ver</span>
          </li>
          <li>
            <Icon name="refresh" /> <span><b>14 gün</b> ücretsiz iade</span>
          </li>
          <li>
            <Icon name="shield" /> <span><b>3D Secure</b> güvenli ödeme</span>
          </li>
          <li>
            <Icon name="tag" /> <span><b>HOSGELDIN10</b> ile ilk siparişe %10</span>
          </li>
        </ul>
      </div>

      <section className="container section">
        <div className="section-head">
          <h2 className="section-title">Kategoriler</h2>
          <Link href="/shop" className="section-link">
            Tüm ürünler <Icon name="chevronRight" size={16} />
          </Link>
        </div>
        <div className="catcircles">
          {categories.map((c) => (
            <Link key={c.id} href={`/shop?categoryId=${c.id}`} className="catcircle">
              <span className="catcircle__img" style={{ background: c.color }}>
                <img src={c.imageUrl} alt="" loading="lazy" />
              </span>
              {c.categoryName}
            </Link>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="flash">
          <div className="flash__head">
            <div>
              <h2 className="section-title">
                <Icon name="bolt" filled /> Flaş fırsatlar
              </h2>
              <p>Gece yarısı yenilenir, stoklarla sınırlı.</p>
            </div>
            <Countdown />
            <Link href={FLASH} className="btn btn-light btn-sm">
              Tümünü gör
            </Link>
          </div>
          <ProductRail products={flash} />
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2 className="section-title">Kampanyalar</h2>
        </div>
        <div className="campaigns">
          {campaigns.slice(2, 8).map((c) => (
            <Link key={c.id} href={c.buttonHref ?? "/shop"} className="campaign" style={{ background: c.backgroundColor }}>
              <img src={c.imageUrl} alt="" loading="lazy" />
              <span className="campaign__copy">
                {c.discount ? <span className="campaign__off">%{c.discount}</span> : null}
                <strong>{c.title}</strong>
                <small>{c.subtitle}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2 className="section-title">Çok satanlar</h2>
          <Link href="/shop?sortBy=bestseller&sortOrder=desc" className="section-link">
            Tümü <Icon name="chevronRight" size={16} />
          </Link>
        </div>
        <ProductRail products={best} />
      </section>

      <section className="container section">
        <div className="section-head">
          <h2 className="section-title">Sana özel seçtiklerimiz</h2>
          <Link href="/shop" className="section-link">
            Daha fazla <Icon name="chevronRight" size={16} />
          </Link>
        </div>
        <div className="grid-products">
          {picks.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="brands">
          <h2 className="section-title">Popüler markalar</h2>
          <div className="brands__row">
            {BRANDS.map((b) => (
              <Link key={b} href={`/shop?brands=${encodeURIComponent(b)}`} className="brand-pill">
                {b}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2 className="section-title">Yeni gelenler</h2>
          <Link href="/shop?sortBy=newest&sortOrder=desc" className="section-link">
            Tümü <Icon name="chevronRight" size={16} />
          </Link>
        </div>
        <ProductRail products={fresh} />
      </section>

      <div className="container">
        <RecentlyViewed />
      </div>

      <section className="container section">
        <div className="newsletter">
          <div>
            <h2>Fırsatları ilk sen duy</h2>
            <p>Haftalık kampanyalar ve sana özel kuponlar e-postana gelsin.</p>
          </div>
          <NewsletterForm />
        </div>
      </section>
    </div>
  );
}
