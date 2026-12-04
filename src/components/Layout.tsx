"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuthStore } from "../store/authStore";
import { useCart } from "../store/cartStore";
import { useFavoriteIds } from "../store/favorites";
import { useLocal } from "../store/uiStore";
import type { Category } from "../types/api";
import { SearchBox } from "./SearchBox";
import { Toaster } from "./Toaster";
import { Icon } from "./ui/Icon";

const TOP_BRANDS = ["Apple", "Samsung", "Nike", "Adidas", "Philips", "LEGO", "Karaca", "L'Oréal"];

export function Layout({ categories, children }: { categories: Category[]; children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();
  const pathname = usePathname();
  const n = useCart().data?.totalItems ?? 0;
  const favCount = useFavoriteIds().data?.length ?? 0;
  const compareCount = useLocal((s) => s.compare.length);
  const [mega, setMega] = useState(false);
  const [userMenu, setUserMenu] = useState(false);

  // Sayfa değişince açık menüler kapansın (render sırasında, efekt zinciri olmadan).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMega(false);
    setUserMenu(false);
  }

  useEffect(() => {
    void useLocal.persist.rehydrate();
  }, []);

  function onLogout() {
    if (user) void api.auth.logout(user.token);
    logout();
    router.push("/");
  }

  return (
    <div className="app-shell">
      <a href="#icerik" className="skip-link">
        İçeriğe geç
      </a>
      <div className="announce">
        <div className="container announce__inner">
          <span>
            <Icon name="truck" size={15} /> 250 ₺ üzeri <b>kargo bedava</b>
          </span>
          <span className="hide-sm">
            <Icon name="gift" size={15} /> İlk siparişe <b>HOSGELDIN10</b> ile %10 indirim
          </span>
          <nav className="announce__links hide-sm">
            <Link href="/shop?sortBy=discount&sortOrder=desc">Flaş ürünler</Link>
            <Link href="/compare">Karşılaştır{compareCount ? ` (${compareCount})` : ""}</Link>
            <ThemeToggle />
          </nav>
        </div>
      </div>

      <header className="header">
        <div className="container header__main">
          <button type="button" className="icon-btn show-sm" onClick={() => setMega((v) => !v)} aria-label="Kategoriler" aria-expanded={mega}>
            <Icon name="menu" />
          </button>
          <Link href="/" className="logo" aria-label="KapıdaMart anasayfa">
            <span className="logo__mark">K</span>
            <span className="logo__name">
              Kapıda<b>Mart</b>
            </span>
          </Link>

          <SearchBox />

          <nav className="header__actions" aria-label="Hesap">
            <div className="usermenu" onMouseLeave={() => setUserMenu(false)}>
              {user ? (
                <button type="button" className="hact" onClick={() => setUserMenu((v) => !v)} onMouseEnter={() => setUserMenu(true)} aria-expanded={userMenu}>
                  <Icon name="user" />
                  <span className="hact__label">{user.firstName}</span>
                </button>
              ) : (
                <Link href={`/login?from=${encodeURIComponent(pathname)}`} className="hact" onMouseEnter={() => setUserMenu(true)}>
                  <Icon name="user" />
                  <span className="hact__label">Giriş yap</span>
                </Link>
              )}
              {userMenu ? (
                <div className="usermenu__panel">
                  {user ? (
                    <>
                      <div className="usermenu__head">
                        <strong>
                          {user.firstName} {user.lastName}
                        </strong>
                        <span className="muted small">{user.email}</span>
                      </div>
                      {user.role === "admin" ? (
                        <Link href="/admin">
                          <Icon name="chart" size={16} /> Yönetim paneli
                        </Link>
                      ) : null}
                      <Link href="/orders">
                        <Icon name="box" size={16} /> Siparişlerim
                      </Link>
                      <Link href="/account/favorites">
                        <Icon name="heart" size={16} /> Favorilerim
                      </Link>
                      <Link href="/account">
                        <Icon name="user" size={16} /> Hesabım
                      </Link>
                      <Link href="/account/notifications">
                        <Icon name="bell" size={16} /> Bildirimler
                      </Link>
                      <button type="button" onClick={onLogout}>
                        <Icon name="logout" size={16} /> Çıkış yap
                      </button>
                    </>
                  ) : (
                    <>
                      <Link href={`/login?from=${encodeURIComponent(pathname)}`} className="btn btn-primary btn-block">
                        Giriş yap
                      </Link>
                      <Link href="/register" className="btn btn-ghost btn-block">
                        Üye ol
                      </Link>
                      <p className="muted small">Demo hesap: demo@kapidamart.com / demo123</p>
                    </>
                  )}
                </div>
              ) : null}
            </div>
            <Link href="/account/favorites" className="hact hide-sm">
              <Icon name="heart" />
              <span className="hact__label">Favoriler</span>
              {favCount ? <span className="hact__badge">{favCount}</span> : null}
            </Link>
            <Link href="/cart" className="hact hact--cart">
              <Icon name="cart" />
              <span className="hact__label">Sepetim</span>
              {n > 0 ? <span className="hact__badge">{n > 99 ? "99+" : n}</span> : null}
            </Link>
          </nav>
        </div>

        <div className="container catbar" onMouseLeave={() => setMega(false)}>
          <button type="button" className="catbar__all hide-sm" onMouseEnter={() => setMega(true)} onClick={() => setMega((v) => !v)} aria-expanded={mega}>
            <Icon name="grid" size={18} /> Tüm kategoriler <Icon name="chevronDown" size={16} />
          </button>
          <nav className="catbar__links" aria-label="Kategoriler">
            {categories.slice(0, 11).map((c) => (
              <Link key={c.id} href={`/shop?categoryId=${c.id}`}>
                {c.categoryName}
              </Link>
            ))}
          </nav>

          {mega ? (
            <div className="mega" role="dialog" aria-label="Kategoriler">
              <div className="mega__grid">
                {categories.map((c) => (
                  <Link key={c.id} href={`/shop?categoryId=${c.id}`} className="mega__cat">
                    <span className="mega__icon" style={{ background: c.color }}>
                      {c.icon}
                    </span>
                    <span>
                      <strong>{c.categoryName}</strong>
                      <small>{c.description}</small>
                    </span>
                  </Link>
                ))}
              </div>
              <aside className="mega__side">
                <span className="search__label">Popüler markalar</span>
                <div className="chips">
                  {TOP_BRANDS.map((b) => (
                    <Link key={b} href={`/shop?brands=${encodeURIComponent(b)}`} className="chip">
                      {b}
                    </Link>
                  ))}
                </div>
                <Link href="/shop?sortBy=discount&sortOrder=desc" className="mega__promo">
                  <Icon name="bolt" /> Günün flaş fırsatları
                </Link>
                <Link href="/shop?sortBy=newest&sortOrder=desc" className="mega__promo mega__promo--alt">
                  <Icon name="star" /> Yeni gelenler
                </Link>
              </aside>
            </div>
          ) : null}
        </div>
      </header>

      <main id="icerik" className="site-main">
        {children}
      </main>

      <footer className="footer">
        <div className="container footer__perks">
          {[
            ["truck", "Hızlı teslimat", "Saat 14:00'e kadar verilen siparişler aynı gün kargoda"],
            ["refresh", "Kolay iade", "14 gün içinde ücretsiz iade"],
            ["shield", "Güvenli ödeme", "3D Secure ve 256 bit SSL"],
            ["store", "Teslimat noktaları", "Siparişini sana en yakın noktadan al"],
          ].map(([icon, title, body]) => (
            <div key={title} className="footer__perk">
              <Icon name={icon as "truck"} size={28} />
              <span>
                <strong>{title}</strong>
                <small>{body}</small>
              </span>
            </div>
          ))}
        </div>
        <div className="container footer__grid">
          <div className="footer__brand">
            <Link href="/" className="logo logo--light">
              <span className="logo__mark">K</span>
              <span className="logo__name">
                Kapıda<b>Mart</b>
              </span>
            </Link>
            <p>Binlerce ürün, kampanyalı fiyatlar ve kapına kadar hızlı teslimat.</p>
            <p className="small">Bu site bir demo vitrindir. Markalar örnek amaçlıdır, gerçek satış yapılmaz.</p>
          </div>
          <div>
            <h3>Kategoriler</h3>
            {categories.slice(0, 6).map((c) => (
              <Link key={c.id} href={`/shop?categoryId=${c.id}`}>
                {c.categoryName}
              </Link>
            ))}
          </div>
          <div>
            <h3>Hesabım</h3>
            <Link href="/orders">Siparişlerim</Link>
            <Link href="/account/favorites">Favorilerim</Link>
            <Link href="/account/addresses">Adreslerim</Link>
            <Link href="/compare">Karşılaştırma</Link>
            <Link href="/cart">Sepetim</Link>
          </div>
          <div>
            <h3>Yardım</h3>
            <span>Müşteri hizmetleri: 0850 000 00 00</span>
            <span>Hafta içi 09:00 – 22:00</span>
            <div className="paybadges" aria-label="Ödeme yöntemleri">
              <span>VISA</span>
              <span>Mastercard</span>
              <span>troy</span>
              <span>3D Secure</span>
            </div>
          </div>
        </div>
        <div className="container footer__bottom">© {new Date().getFullYear()} KapıdaMart · Next.js demo vitrin</div>
      </footer>

      <nav className="tabbar" aria-label="Alt menü">
        <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
          <Icon name="home" />
          Anasayfa
        </Link>
        <button type="button" onClick={() => { setMega((v) => !v); window.scrollTo({ top: 0 }); }}>
          <Icon name="grid" />
          Kategoriler
        </button>
        <Link href="/account/favorites" aria-current={pathname === "/account/favorites" ? "page" : undefined}>
          <Icon name="heart" />
          Favoriler
        </Link>
        <Link href="/cart" aria-current={pathname === "/cart" ? "page" : undefined}>
          <span className="tabbar__icon">
            <Icon name="cart" />
            {n > 0 ? <span className="hact__badge">{n}</span> : null}
          </span>
          Sepetim
        </Link>
        <Link href={user ? "/account" : "/login"} aria-current={pathname.startsWith("/account") ? "page" : undefined}>
          <Icon name="user" />
          Hesabım
        </Link>
      </nav>

      <Toaster />
    </div>
  );
}

function ThemeToggle() {
  const theme = useLocal((s) => s.theme);
  const setTheme = useLocal((s) => s.setTheme);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" className="theme-toggle" onClick={() => setTheme(next)} aria-label={next === "dark" ? "Karanlık temaya geç" : "Aydınlık temaya geç"}>
      <Icon name={theme === "dark" ? "sun" : "moon"} size={15} />
      {theme === "dark" ? "Aydınlık" : "Karanlık"}
    </button>
  );
}
