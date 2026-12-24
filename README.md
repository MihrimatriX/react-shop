# KapıdaMart — demo pazaryeri

Next.js 16 (App Router) ile yazılmış, büyük Türk pazaryerlerini andıran bir e-ticaret vitrini. **Arka uç aynı uygulamanın içinde** çalışır: `src/app/api/[...slug]/route.ts` REST uçlarını sunar, veri `src/server/` altında bellekte tutulur. GitHub Pages sürümünde aynı API tarayıcıda çalışır. Ayrı bir sunucu veya veritabanı gerekmez.

> Demo amaçlıdır: markalar örnektir, gerçek satış yapılmaz. Sunucu sürümünde veriler süreç belleğindedir; Pages sürümünde tarayıcının `localStorage`'ındadır.

![Anasayfa](docs/screenshots/home.png)

## Demo hesaplar ve kodlar

| Ne | Değer |
|---|---|
| Müşteri | `demo@kapidamart.com` / `demo123` (hazır sepet, favoriler ve geçmiş siparişler) |
| Satıcı paneli | `admin@kapidamart.com` / `admin123` → `/admin` |
| 3D Secure doğrulama kodu | `123456` |
| Kuponlar | `HOSGELDIN10` (%10, en az 500 ₺) · `KAPIDA250` (250 ₺, en az 2.000 ₺) · `KARGOBEDAVA` |

## Neler var?

**Katalog**
- 17 kategori × 24 = 408 deterministik ürün: marka, satıcı, renk ve beden varyantları, teknik özellikler, satış/favori sayıları.
- Her ürünün 4 görseli (stüdyo, yakın plan, renkli zemin, bilgi kartı) ve her renk için ayrı görseli var. Görseller `scripts/gen-media.ts` ile SVG olarak üretilir (bkz. [Görseller](#görseller)).
- Kategoriye özgü, tutarlı yorumlar: puan dağılımı, doğrulanmış alıcı rozeti, "faydalı" oyu, varyant bilgisi.

**Vitrin**
- Otomatik dönen hero slider, geri sayımlı flaş fırsatlar, kampanya kartları, çok satanlar ve yeni gelenler rafları, son gezilenler.
- Mega menü, Türkçe karakterden bağımsız canlı arama önerileri (`kulaklik` → "Kulaklık"), klavyeyle gezilebilir combobox.
- Mağaza: kategori, marka (sayılarla), fiyat aralığı, puan, stokta/indirimli/hızlı teslimat/kargo bedava filtreleri; 7 sıralama; mobil filtre çekmecesi; iskelet yükleyiciler.
- Karanlık mod (sistem tercihine uyar, seçim kalıcı), mobil alt menü, toast bildirimleri.

**Alışveriş akışı**
- Ürün sayfası: galeri + yakınlaştırma, renk seçince görsellerin değişmesi, beden seçimi zorunluluğu, "Birlikte iyi gider", karşılaştırmaya ekleme.
- Sepet: varyant satırları, ücretsiz kargo ilerleme çubuğu, kupon kodu veya tek tıkla kupon seçimi.
- Ödeme: adres ve kart seçimi/ekleme, standart / hızlı / teslimat noktası kargo seçenekleri, sözleşme onayı ve **3D Secure** doğrulama penceresi. Sipariş yalnızca doğrulanmış ödeme belirteciyle ve tutar değişmediyse oluşur.
- Sipariş takibi: zaman çizelgesi, kargo takip numarası, demo "sonraki adım" düğmesi, iptal ve iade talebi.
- Ürün karşılaştırma (en fazla 4 ürün), favoriler.

**Satıcı paneli (`/admin`)**
- Ciro, sipariş, ortalama sepet ve müşteri KPI'ları, son 30 gün ciro grafiği, sipariş durum dağılımı, en çok kazandıran ürünler, stoğu azalanlar.
- Sipariş yönetimi (durum ilerletme) ve ürün düzenleme: fiyat, indirim, stok ve satışta/pasif değişiklikleri vitrine anında yansır.

| | |
|---|---|
| ![Mağaza](docs/screenshots/shop.png) | ![Ürün](docs/screenshots/product.png) |
| ![Canlı arama](docs/screenshots/search.png) | ![Sepet](docs/screenshots/cart.png) |
| ![3D Secure](docs/screenshots/3ds.png) | ![Sipariş takibi](docs/screenshots/order.png) |
| ![Satıcı paneli](docs/screenshots/admin.png) | ![Karanlık mod](docs/screenshots/dark.png) |

<img src="docs/screenshots/mobile.png" alt="Mobil görünüm" width="300">

## Hızlı başlangıç

Node.js 22.13+ veya 24+ gerekir (CI ve Docker, Node 26 LTS kullanır).

```bash
npm install
npm run dev
```

http://localhost:3000

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu (önce görselleri üretir) |
| `npm run build` / `npm start` | Üretim derlemesi / çalıştırma (`output: "standalone"`) |
| `npm run media` | Ürün, kategori ve kampanya görsellerini `public/media` altına üretir |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm test` | Katalog kontrolleri: fiyat, varyant görselleri, Türkçe arama, facet sayıları, sıralama (`src/server/catalog.check.ts`) |
| `npm run e2e` | Playwright duman testi: arama, filtre, varyantlı sepete ekleme, kupon → 3D Secure → sipariş, satıcı paneli, karanlık mod, mobil |

`npm run e2e` geliştirme sunucusunu kendisi açar. Hazır bir adrese karşı koşmak için `BASE_URL=http://localhost:3200/react-shop npm run e2e`. Tarayıcı yoksa bir kez `npx playwright install chromium`.

Docker: `docker compose up --build` (port 5343, harici `proxy-network` ağı gerekir).

## GitHub Pages

`main`'e her push'ta `.github/workflows/pages.yml`:

1. `npm run lint`, `npm run typecheck` ve `npm test` çalıştırır,
2. `src/app/api` klasörünü kaldırıp `GITHUB_PAGES=true NEXT_PUBLIC_MOCK_API=true` ile statik export alır (`basePath: /react-shop`),
3. çıktıyı `/react-shop` alt yolunda sunup Playwright duman testinden geçirir,
4. testler geçerse yayınlar.

Pages sürümünde `src/lib/mockApi.ts`, `src/server/handle.ts`'i tarayıcıda çağırır ve durumu `localStorage`'daki `kapidamart-db` anahtarında saklar. Sıfırlamak için bu anahtarı silmek yeterli.

## Görseller

Bu ortamdan dış fotoğraf servislerine erişim olmadığı ve lisans derdi olmasın diye ürün görselleri kodla çizilir: `src/server/art.ts` ~100 ürün tipi için (tişört, kulaklık, kitap, mama, matkap…) parametrik SVG çizer; renk, marka ve etiket ürüne göre değişir. `npm run media` 2.500+ dosyayı yaklaşık 0,2 saniyede üretir. Dosyalar git'e girmez (`public/media` `.gitignore`'da) ve `predev`/`prebuild` ile otomatik oluşur.

Gerçek fotoğraf kullanmak isterseniz `catalog.ts`'teki `media()` yardımcısının döndürdüğü adresi CDN'inize çevirmek yeterli; geri kalan her şey `images[]` dizisini kullanır.

## Yapı

```text
src/
  app/                 # Rotalar, metadata, sitemap/robots/OG görselleri
    api/[...slug]/     # Tüm REST uçları (tek dosya, elle eşleşen yollar)
    admin/             # Satıcı paneli rotaları
  server/
    art.ts             # Parametrik SVG ürün/kampanya çizimleri
    catalog.ts         # 408 ürün, varyantlar, satıcılar, yorumlar, kampanyalar, filtre/facet
    store.ts           # Kullanıcı, oturum, sepet, kupon, kargo, 3DS, sipariş, admin (bellek içi)
    handle.ts          # REST yönlendirici (sunucuda ve Pages'te tarayıcıda ortak)
    respond.ts         # { success, data } / { success:false, code, message } yanıtları
  views/               # Sayfa bileşenleri (admin/ dahil)
  components/          # Layout, ProductCard, HeroSlider, SearchBox, Countdown, ui/Icon…
  lib/                 # api istemcisi, sahte API, format, SEO yardımcıları
  store/               # Zustand: oturum, tema/son gezilenler/karşılaştırma, toast; favori kancaları
scripts/gen-media.ts   # SVG görsel üretici
tests/smoke.spec.ts    # Playwright duman testi
```

## Önemli davranışlar

- **Oturum:** Girişte opak bir token üretilir (JWT değil), `localStorage`'da saklanır ve `Authorization: Bearer` ile gönderilir. Sunucu 401 dönerse istemci oturumu kapatır. `/admin` uçları `role: "admin"` ister.
- **Fiyat:** İndirimli satış fiyatı (`price`) tek kaynaktır; sepet, sipariş, filtre ve SEO hepsi bunu kullanır. Kargo ücreti kuralı (`250 ₺` üzeri standart kargo bedava, hızlı teslimat her zaman ücretli) sunucuda hesaplanır; ödeme sayfası aynı kuralı yalnızca göstermek için kullanır.
- **Sipariş:** İstemcinin gönderdiği listeden değil, sunucudaki sepetten oluşturulur. 3D Secure ile doğrulanmış bir ödeme belirteci ister; tutar doğrulamadan sonra değiştiyse (`PAYMENT_AMOUNT_CHANGED`) reddedilir. `Idempotency-Key` başlığı aynı siparişin tekrar oluşmasını engeller. İptal edilen siparişin stoğu geri döner.
- **Stok:** Aynı ürünün farklı renk/beden satırları toplam stoğu aşamaz.
- **SEO:** Ana sayfa ve ürün sayfaları sunucuda veriyle render edilir; ürün sayfaları ve ürün OG görselleri build sırasında statik üretilir. Ürün JSON-LD'si marka, satıcı ve tüm görselleri içerir.

## Ortam değişkenleri

| Anahtar | Açıklama |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Kanonik adres (OG, sitemap, robots). Sonda `/` olmasın. |
| `NEXT_PUBLIC_API_URL` | API başka bir origin'deyse taban adresi; boşsa aynı uygulamadaki `/api` kullanılır. |
| `NEXT_PUBLIC_MOCK_API` | `true` ise API istekleri tarayıcıdaki sahte API'ye gider (GitHub Pages). |
