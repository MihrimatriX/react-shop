import type { Campaign, Category, ColorOption, Product, Review, Seller } from "../types/api";
import type { Art, ArtSpec } from "./art";

// Katalog tamamen deterministiktir: aynı kod her ortamda (sunucu, build, tarayıcı mock'u) aynı 408 ürünü üretir.
// Görseller scripts/gen-media.ts ile public/media altına SVG olarak yazılır (ART_SPECS + bannerSpecs).

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const media = (p: string) => `${BASE}/media/${p}`;

// ---------------------------------------------------------------- yardımcılar

function rnd(seed: number): number {
  const t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  return ((t ^ (t + Math.imul(t ^ (t >>> 7), t | 61))) >>> 0) / 4294967296;
}
const pick = <T,>(arr: readonly T[], seed: number) => arr[Math.floor(rnd(seed) * arr.length)];
function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Fiyatı Türk perakende alışkanlığına yuvarlar: 1.249,90 / 89,90 / 14.999 */
function retail(n: number) {
  if (n < 100) return Math.floor(n) + 0.9;
  if (n < 1000) return Math.floor(n / 10) * 10 + 9.9;
  if (n < 10000) return Math.floor(n / 50) * 50 + 49.9;
  return Math.floor(n / 500) * 500 + 499;
}
const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- renkler

const C = {
  siyah: { name: "Siyah", hex: "#1f2937" },
  beyaz: { name: "Beyaz", hex: "#f1f5f9" },
  lacivert: { name: "Lacivert", hex: "#1e3a8a" },
  gri: { name: "Gri", hex: "#9ca3af" },
  antrasit: { name: "Antrasit", hex: "#4b5563" },
  bej: { name: "Bej", hex: "#d6c3a5" },
  haki: { name: "Haki", hex: "#6b7a3a" },
  bordo: { name: "Bordo", hex: "#7f1d1d" },
  kirmizi: { name: "Kırmızı", hex: "#dc2626" },
  mavi: { name: "Mavi", hex: "#3b82f6" },
  acikMavi: { name: "Açık Mavi", hex: "#93c5fd" },
  yesil: { name: "Yeşil", hex: "#16a34a" },
  pembe: { name: "Pembe", hex: "#f9a8d4" },
  lila: { name: "Lila", hex: "#c4b5fd" },
  turuncu: { name: "Turuncu", hex: "#f97316" },
  sari: { name: "Sarı", hex: "#facc15" },
  kahve: { name: "Kahverengi", hex: "#7c4a2d" },
  gumus: { name: "Gümüş", hex: "#cbd5e1" },
  krem: { name: "Krem", hex: "#f5ecd7" },
  ekru: { name: "Ekru", hex: "#ede4d3" },
  denim: { name: "Denim", hex: "#3b5b8c" },
  mint: { name: "Mint", hex: "#99f6e4" },
} satisfies Record<string, ColorOption>;

type Palette = readonly ColorOption[];
const P = {
  apparel: [C.siyah, C.beyaz, C.lacivert, C.gri, C.bej, C.haki, C.bordo, C.ekru],
  denim: [C.denim, C.acikMavi, C.siyah, C.antrasit],
  bright: [C.kirmizi, C.mavi, C.yesil, C.sari, C.turuncu, C.pembe, C.lila],
  device: [C.siyah, C.beyaz, C.gumus, C.antrasit, C.mavi],
  phone: [C.siyah, C.beyaz, C.mavi, C.lila, C.yesil, C.gumus],
  shoe: [C.siyah, C.beyaz, C.gri, C.lacivert, C.kirmizi, C.bej],
  leather: [C.siyah, C.kahve, C.bordo],
  home: [C.beyaz, C.gri, C.bej, C.krem, C.antrasit, C.mint, C.lila],
  sport: [C.siyah, C.mavi, C.yesil, C.turuncu, C.lila, C.pembe],
  baby: [C.acikMavi, C.pembe, C.mint, C.krem, C.gri],
  pet: [C.kirmizi, C.mavi, C.yesil, C.turuncu, C.siyah],
  wood: [C.kahve, C.siyah, C.beyaz, C.bej],
} as const;

const SIZES = {
  apparel: ["XS", "S", "M", "L", "XL", "XXL"],
  pants: ["28", "29", "30", "31", "32", "33", "34", "36"],
  shoe: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"],
  kids: ["24", "26", "28", "30", "32", "34"],
  baby: ["0-3 Ay", "3-6 Ay", "6-12 Ay", "12-18 Ay"],
} as const;

// ---------------------------------------------------------------- katalog tanımı

type Item = {
  n: string;
  art: Art;
  min: number;
  max: number;
  /** Renk seçenekleri; yoksa ambalaj ürünüdür (renk marka renginden gelir) */
  colors?: Palette;
  sizes?: readonly string[];
  /** Ambalaj alt satırı */
  sub?: string;
  /** Ürüne özel teknik özellikler */
  specs?: [string, string][];
  /** Kitaplar için yazar */
  author?: string;
  desc?: string;
};

type CatDef = {
  id: number;
  name: string;
  desc: string;
  icon: string;
  bg: string;
  accent: string;
  brands: string[];
  items: Item[];
  /** Kategoriye özgü genel özellikler */
  specs: (brand: string, seed: number) => [string, string][];
};

const origin = (seed: number) => pick(["Türkiye", "Türkiye", "Çin", "Almanya", "Vietnam", "İtalya", "Güney Kore"], seed);
const warranty = (seed: number) => pick(["2 yıl distribütör garantili", "2 yıl resmi garanti", "3 yıl üretici garantisi"], seed);

const CATS: CatDef[] = [
  {
    id: 1, name: "Elektronik", desc: "TV, ses sistemleri, şarj ve aksesuar", icon: "📺", bg: "#e0e7ff", accent: "#4f46e5",
    brands: ["Philips", "Sony", "JBL", "Anker", "Xiaomi", "Samsung"],
    specs: (_b, s) => [["Garanti", warranty(s)], ["Menşei", origin(s + 1)]],
    items: [
      { n: '4K QLED Smart TV 55"', art: "tv", min: 21999, max: 38999, colors: [C.siyah], specs: [["Ekran", '55" / 139 cm'], ["Çözünürlük", "3840×2160 (4K UHD)"], ["Yenileme hızı", "120 Hz"], ["İşletim sistemi", "Google TV"], ["HDMI", "4 × HDMI 2.1"]], desc: "Canlı renkler ve derin siyahlar sunan QLED panel, 120 Hz akıcılık ve HDMI 2.1 ile oyun konsollarına tam uyum." },
      { n: "Soundbar 3.1 Kablosuz Subwoofer", art: "soundbar", min: 4999, max: 11999, colors: [C.siyah, C.antrasit], specs: [["Kanal", "3.1"], ["Toplam güç", "430 W"], ["Bağlantı", "HDMI eARC, Bluetooth 5.3, Optik"], ["Dolby Atmos", "Var"]], desc: "Diyaloğu ön plana çıkaran merkez kanal ve kablosuz subwoofer ile sinema sesini salonunuza getirir." },
      { n: "Taşınabilir Bluetooth Hoparlör", art: "speaker", min: 1299, max: 4499, colors: [C.siyah, C.mavi, C.kirmizi, C.yesil], specs: [["Pil ömrü", "20 saat"], ["Su geçirmezlik", "IP67"], ["Bluetooth", "5.3"], ["Çıkış gücü", "30 W"]], desc: "IP67 suya ve toza dayanıklı gövde, 20 saate varan pil ömrü ve güçlü baslar." },
      { n: "Powerbank 20000 mAh 22.5W", art: "powerbank", min: 699, max: 1599, colors: [C.siyah, C.beyaz, C.mavi], specs: [["Kapasite", "20000 mAh"], ["Çıkış", "USB-C PD 22.5 W + 2× USB-A"], ["Ağırlık", "380 g"]], desc: "Telefonunuzu 4 kata kadar şarj eden yüksek kapasite, PD hızlı şarj desteği." },
      { n: "USB-C GaN Şarj Aleti 65W", art: "charger", min: 549, max: 1299, colors: [C.beyaz, C.siyah], specs: [["Güç", "65 W"], ["Teknoloji", "GaN II"], ["Port", "2× USB-C, 1× USB-A"]], desc: "Laptop, tablet ve telefonu tek adaptörle hızlı şarj edin. GaN teknolojisi sayesinde %40 daha küçük." },
      { n: "Full HD Webcam Mikrofonlu", art: "webcam", min: 699, max: 2299, colors: [C.siyah], specs: [["Çözünürlük", "1080p 30 fps"], ["Mikrofon", "Çift, gürültü engelleme"], ["Bağlantı", "USB-A / USB-C"]], desc: "Toplantı ve yayınlar için net görüntü, otomatik ışık düzeltme ve çift mikrofon." },
      { n: "HDMI 2.1 Kablo 2 m", art: "cable", min: 149, max: 449, colors: [C.siyah, C.gri], specs: [["Uzunluk", "2 m"], ["Destek", "8K60 / 4K120, eARC"]], desc: "Örgü kaplamalı dayanıklı kablo, 48 Gbps bant genişliği." },
      { n: "Kablosuz Sessiz Mouse", art: "mouse", min: 199, max: 899, colors: [C.siyah, C.beyaz, C.lila, C.mavi], specs: [["DPI", "800-4000"], ["Bağlantı", "2.4 GHz + Bluetooth"], ["Pil", "18 ay (AA)"]], desc: "Sessiz tıklama, ergonomik tasarım ve çoklu cihaz bağlantısı." },
    ],
  },
  {
    id: 2, name: "Moda", desc: "Kadın, erkek giyim ve aksesuar", icon: "👗", bg: "#fce7f3", accent: "#db2777",
    brands: ["Mavi", "LC Waikiki", "Defacto", "Koton", "H&M", "Pull&Bear"],
    specs: (_b, s) => [["Kumaş", pick(["%100 Pamuk", "%95 Pamuk %5 Elastan", "%60 Pamuk %40 Polyester"], s)], ["Kalıp", pick(["Regular fit", "Slim fit", "Oversize", "Relaxed fit"], s + 1)], ["Yıkama", "30°C, ters çevirerek"], ["Menşei", "Türkiye"]],
    items: [
      { n: "Slim Fit Jean Pantolon", art: "pants", min: 599, max: 1499, colors: P.denim, sizes: SIZES.pants, desc: "Esnek dokulu denim kumaş, gün boyu konfor. Modelin üzerindeki ürün 31 bedendir." },
      { n: "Basic Bisiklet Yaka Tişört", art: "tee", min: 199, max: 449, colors: P.apparel, sizes: SIZES.apparel, desc: "Yumuşak dokulu süprem kumaştan, her kombine uyan temel parça." },
      { n: "Oversize Kapüşonlu Sweatshirt", art: "hoodie", min: 449, max: 1099, colors: P.apparel, sizes: SIZES.apparel, desc: "İçi şardonlu üç iplik kumaş, kanguru cep ve ayarlanabilir kapüşon." },
      { n: "Oxford Pamuklu Gömlek", art: "shirt", min: 399, max: 999, colors: [C.beyaz, C.acikMavi, C.bej, C.lacivert], sizes: SIZES.apparel, desc: "Ofisten hafta sonuna, düğmeli yaka klasik Oxford gömlek." },
      { n: "Desenli Midi Elbise", art: "dress", min: 549, max: 1499, colors: [C.lacivert, C.bordo, C.haki, C.siyah, C.pembe], sizes: SIZES.apparel, desc: "Akışkan viskon kumaş, beli kuşaklı midi boy elbise." },
      { n: "Kruvaze Trençkot", art: "coat", min: 1499, max: 3999, colors: [C.bej, C.haki, C.siyah], sizes: SIZES.apparel, desc: "Su itici kumaş, kemerli ve apoletli klasik trençkot." },
      { n: "Pike Polo Yaka Tişört", art: "polo", min: 299, max: 799, colors: P.apparel, sizes: SIZES.apparel, desc: "Nefes alan pike örgü, düğmeli polo yaka." },
      { n: "Eşofman Altı Jogger", art: "pants", min: 349, max: 899, colors: [C.siyah, C.gri, C.lacivert, C.haki], sizes: SIZES.apparel, desc: "Paçası lastikli, beli bağcıklı rahat jogger." },
    ],
  },
  {
    id: 3, name: "Kitap", desc: "Roman, klasik, kişisel gelişim", icon: "📚", bg: "#fef3c7", accent: "#b45309",
    brands: ["Can Yayınları", "İş Bankası Kültür", "Yapı Kredi Yayınları", "Everest", "Doğan Kitap"],
    specs: (_b, s) => [["Kapak", pick(["Karton kapak", "Ciltli"], s)], ["Kâğıt", "Şamua"], ["Dil", "Türkçe"], ["Ebat", "13,5 × 21 cm"]],
    items: [
      { n: "Kırmızı Pazartesi", author: "G. García Márquez", art: "book", min: 99, max: 179, specs: [["Sayfa", "104"], ["Çevirmen", "Seyhan Uçar"]] },
      { n: "Simyacı", author: "Paulo Coelho", art: "book", min: 129, max: 229, specs: [["Sayfa", "188"]] },
      { n: "Suç ve Ceza", author: "F. Dostoyevski", art: "book", min: 149, max: 349, specs: [["Sayfa", "687"]] },
      { n: "1984", author: "George Orwell", art: "book", min: 119, max: 229, specs: [["Sayfa", "352"]] },
      { n: "Şeker Portakalı", author: "J. M. de Vasconcelos", art: "book", min: 99, max: 189, specs: [["Sayfa", "182"]] },
      { n: "İçimizdeki Şeytan", author: "Sabahattin Ali", art: "book", min: 89, max: 169, specs: [["Sayfa", "264"]] },
      { n: "Tutunamayanlar", author: "Oğuz Atay", art: "book", min: 249, max: 449, specs: [["Sayfa", "724"]] },
      { n: "Kürk Mantolu Madonna", author: "Sabahattin Ali", art: "book", min: 79, max: 159, specs: [["Sayfa", "160"]] },
    ],
  },
  {
    id: 4, name: "Oyuncak", desc: "Eğitici ve eğlenceli oyuncaklar", icon: "🧸", bg: "#fef9c3", accent: "#ea580c",
    brands: ["LEGO", "Playmobil", "Fisher-Price", "Hasbro", "Ravensburger"],
    specs: (_b, s) => [["Yaş grubu", pick(["3+ yaş", "5+ yaş", "6-12 yaş", "8+ yaş"], s)], ["Pil", pick(["Gerekmez", "Dahil"], s + 2)], ["Güvenlik", "CE / TSE uygun"]],
    items: [
      { n: "Şehir İtfaiye Seti 754 Parça", art: "bricks", min: 1999, max: 4999, sub: "754 parça", specs: [["Parça", "754"]], desc: "Minifigürler, itfaiye aracı ve merdivenli istasyon ile saatlerce yaratıcı oyun." },
      { n: "Ahşap Alfabe Blokları 100'lü", art: "blocks", min: 299, max: 799, desc: "Doğal boyalı, kenarları yuvarlatılmış ahşap bloklar." },
      { n: "Puzzle 1000 Parça Manzara", art: "puzzle", min: 249, max: 599, sub: "1000 parça", specs: [["Boyut", "70 × 50 cm"]], desc: "Kalın karton, parlama yapmayan mat baskı." },
      { n: "Uzaktan Kumandalı Arazi Aracı", art: "rccar", min: 899, max: 2999, colors: P.bright, specs: [["Ölçek", "1:16"], ["Hız", "25 km/s"], ["Menzil", "80 m"]], desc: "Şarjlı batarya, 4×4 çekiş ve amortisörlü süspansiyon." },
      { n: "Oyuncak Bebek Beşiği", art: "crib", min: 399, max: 1199, colors: [C.beyaz, C.pembe, C.kahve], desc: "Sallanan ahşap beşik, yastık ve battaniye dahil." },
      { n: "STEM Kodlama Robotu", art: "robot", min: 1299, max: 3999, colors: [C.mavi, C.turuncu, C.yesil], specs: [["Programlama", "Blok tabanlı, uygulama ile"]], desc: "Çocuklar için kodlamaya ilk adım, 30+ görev kartı." },
      { n: "Peluş Ayı 45 cm", art: "teddy", min: 249, max: 699, colors: [C.kahve, C.bej, C.pembe, C.gri], specs: [["Boy", "45 cm"]], desc: "Yıkanabilir, hipoalerjenik dolgu." },
      { n: "Aile Kart Oyunu", art: "cards", min: 149, max: 449, colors: P.bright, specs: [["Oyuncu", "2-8"]], desc: "Hızlı öğrenilen, kahkaha garantili kart oyunu." },
    ],
  },
  {
    id: 5, name: "Bahçe", desc: "Bitki, saksı ve bahçe aletleri", icon: "🌿", bg: "#dcfce7", accent: "#15803d",
    brands: ["Gardena", "Fiskars", "Bosch", "Aloé", "Kärcher"],
    specs: (_b, s) => [["Garanti", "2 yıl"], ["Menşei", origin(s)]],
    items: [
      { n: "Budama Makası Bypass", art: "shears", min: 249, max: 899, colors: [C.turuncu, C.yesil, C.kirmizi], desc: "Paslanmaz çelik bıçak, kaymaz saplı ergonomik tutuş." },
      { n: "Dekoratif Saksı Seti 3'lü", art: "planters", min: 299, max: 899, colors: [C.beyaz, C.antrasit, C.bej, C.krem], desc: "Drenaj delikli, iç ve dış mekâna uygun saksılar." },
      { n: "Sulama Hortumu 20 m Set", art: "hose", min: 449, max: 1299, colors: [C.yesil, C.turuncu], specs: [["Uzunluk", "20 m"], ["Çap", '1/2"']], desc: "Bükülmeye dayanıklı, UV korumalı hortum; tabanca başlık dahil." },
      { n: "Elektrikli Çim Biçme Makinesi", art: "mower", min: 3999, max: 9999, colors: [C.yesil, C.turuncu], specs: [["Motor", "1400 W"], ["Kesim genişliği", "34 cm"], ["Toplama haznesi", "40 L"]], desc: "Hafif gövde, 6 kademe yükseklik ayarı." },
      { n: "Orkide Toprağı 10 L", art: "bag", min: 99, max: 249, sub: "10 litre", desc: "Çam kabuğu ve perlit karışımı, ideal havalanma." },
      { n: "Nitril Bahçe Eldiveni", art: "gloves", min: 79, max: 249, colors: [C.yesil, C.turuncu, C.pembe], sizes: ["S", "M", "L"], desc: "Dikenlere karşı korumalı, nefes alan sırt." },
      { n: "Solar Bahçe Lambası 4'lü", art: "solarlamp", min: 299, max: 899, colors: [C.siyah], desc: "Gün ışığıyla şarj olur, akşam otomatik yanar." },
      { n: "Kompost Kovası 60 L", art: "bin", min: 449, max: 1199, colors: [C.yesil, C.antrasit], desc: "Hava kanallı tasarım, kokusuz kompost." },
    ],
  },
  {
    id: 6, name: "Petshop", desc: "Mama, kum ve evcil hayvan aksesuarı", icon: "🐾", bg: "#ffedd5", accent: "#c2410c",
    brands: ["Royal Canin", "Pro Plan", "Whiskas", "Pedigree", "Felix"],
    specs: (_b, s) => [["Uygun tür", pick(["Kedi", "Köpek", "Kedi & Köpek"], s)], ["Menşei", origin(s + 3)]],
    items: [
      { n: "Yetişkin Kedi Maması Tavuklu 3 kg", art: "bag", min: 499, max: 1299, sub: "3 kg", desc: "Tam ve dengeli besin, tüy yumağı kontrolü." },
      { n: "Yaş Mama Pouch 12'li", art: "tray", min: 199, max: 449, sub: "12 × 85 g", desc: "Sos içinde et parçacıkları, damak tadına göre çeşitler." },
      { n: "Topaklanan Kedi Kumu 10 L", art: "bag", min: 149, max: 399, sub: "10 litre", desc: "Hızlı topaklanır, toz yapmaz, koku kontrollü." },
      { n: "Ayarlanabilir Köpek Tasması", art: "collar", min: 99, max: 399, colors: P.pet, sizes: ["S", "M", "L"], desc: "Yansıtıcı şeritli, paslanmaz tokalı tasma." },
      { n: "Kedi Tırmalama Tahtası", art: "scratcher", min: 249, max: 899, colors: [C.bej, C.gri, C.mavi], desc: "Doğal sisal ip, oyuncaklı tepe platformu." },
      { n: "Paslanmaz Mama Kabı İkili", art: "bowl", min: 149, max: 449, colors: [C.gumus, C.siyah, C.pembe], desc: "Kaydırmaz taban, bulaşık makinesinde yıkanabilir." },
      { n: "Oyuncak Top Seti 3'lü", art: "balls", min: 79, max: 249, colors: P.pet, desc: "Doğal kauçuk, diş dostu oyuncaklar." },
      { n: "Tüy Toplama Rulosu", art: "lintroller", min: 59, max: 149, colors: [C.mavi, C.turuncu, C.yesil], desc: "Yeniden kullanılabilir, kıyafet ve koltuklar için." },
    ],
  },
  {
    id: 7, name: "Müzik", desc: "Enstrüman ve stüdyo ekipmanı", icon: "🎸", bg: "#ede9fe", accent: "#7c3aed",
    brands: ["Yamaha", "Fender", "Casio", "Roland", "Ibanez"],
    specs: (_b, s) => [["Garanti", warranty(s)], ["Menşei", origin(s + 5)]],
    items: [
      { n: "Akustik Gitar 4/4", art: "guitar", min: 2999, max: 9999, colors: [C.kahve, C.siyah, C.bej], specs: [["Gövde", "Ladin kapak, maun yan/sırt"], ["Tel", "Çelik"]], desc: "Dengeli ton, kolay çalınabilir sap. Kılıf hediyeli." },
      { n: "Dijital Piyano 88 Tuş", art: "keyboard", min: 14999, max: 34999, colors: [C.siyah, C.beyaz], specs: [["Tuş", "88 ağırlıklı çekiç aksiyon"], ["Polifoni", "192"]], desc: "Gerçek piyano hissi veren ağırlıklı tuşlar, kulaklık çıkışı." },
      { n: "Soprano Ukulele Seti", art: "ukulele", min: 799, max: 2499, colors: [C.kahve, C.pembe, C.mavi, C.sari], desc: "Kılıf, akort aleti ve pena ile başlangıç seti." },
      { n: "Elektronik Davul Seti", art: "drums", min: 9999, max: 24999, colors: [C.siyah], specs: [["Ped", "5 ped + 3 zil"], ["Ses", "300+"]], desc: "Kompakt ve sessiz pratik için mesh pedler." },
      { n: "USB Kondenser Mikrofon", art: "mic", min: 999, max: 3999, colors: [C.siyah, C.gumus], specs: [["Kutup", "Kardioid"], ["Örnekleme", "24-bit/96 kHz"]], desc: "Podcast ve yayın için tak-çalıştır stüdyo kalitesi." },
      { n: "Elektro Gitar Teli Seti", art: "box", min: 149, max: 449, sub: "10-46", desc: "Nikel kaplama, parlak ve dengeli ton." },
      { n: "Mekanik Metronom", art: "metronome", min: 499, max: 1299, colors: [C.siyah, C.kahve], desc: "Pilsiz çalışan klasik metronom, 40-208 BPM." },
      { n: "Gitar Amfisi 20W", art: "amp", min: 2499, max: 6999, colors: [C.siyah, C.kirmizi], specs: [["Güç", "20 W"], ["Efekt", "Overdrive, reverb"]], desc: "Ev pratiği için güçlü ses, kulaklık çıkışı." },
    ],
  },
  {
    id: 8, name: "Ofis", desc: "Kırtasiye ve ofis teknolojisi", icon: "🖨️", bg: "#e0f2fe", accent: "#0369a1",
    brands: ["HP", "Canon", "Faber-Castell", "Stabilo", "Epson"],
    specs: (_b, s) => [["Garanti", warranty(s)], ["Menşei", origin(s + 7)]],
    items: [
      { n: "Mono Lazer Yazıcı Wi-Fi", art: "printer", min: 3999, max: 8999, colors: [C.beyaz, C.antrasit], specs: [["Hız", "29 sayfa/dk"], ["Bağlantı", "Wi-Fi, USB"], ["Çift taraflı", "Otomatik"]], desc: "Kompakt, hızlı ve ekonomik lazer baskı." },
      { n: "A4 Fotokopi Kâğıdı 500'lü", art: "ream", min: 149, max: 299, colors: [C.mavi, C.yesil], sub: "500 yaprak", desc: "80 g/m², sıkışma yapmayan premium kâğıt." },
      { n: "Mürekkep Kartuşu XL", art: "cartridge", min: 399, max: 1199, colors: [C.siyah, C.mavi, C.kirmizi, C.sari], desc: "Yüksek kapasiteli orijinal kartuş." },
      { n: "Masaüstü Düzenleyici", art: "organizer", min: 149, max: 499, colors: P.wood, desc: "Kalemlik, not kâğıdı ve evrak bölmeli." },
      { n: "Ergonomik Ofis Koltuğu", art: "officechair", min: 3999, max: 12999, colors: [C.siyah, C.gri, C.lacivert], specs: [["Bel desteği", "Ayarlanabilir"], ["Kol", "3D"], ["Taşıma", "150 kg"]], desc: "File sırt, bel desteği ve senkron mekanizma." },
      { n: "A4 Laminasyon Makinesi", art: "laminator", min: 699, max: 1999, colors: [C.beyaz, C.gri], desc: "3 dakikada ısınır, 80-125 mikron poşet." },
      { n: "Metal Zımba Makinesi", art: "stapler", min: 99, max: 349, colors: [C.siyah, C.mavi, C.kirmizi], desc: "30 sayfa kapasiteli, kaymaz taban." },
      { n: "Spiralli Defter A4 80 Yaprak", art: "notebook", min: 59, max: 149, colors: P.bright, sub: "80 yaprak", desc: "Kareli, mikro delikli kopartılabilir yapraklar." },
    ],
  },
  {
    id: 9, name: "Telefon", desc: "Akıllı telefon, saat ve aksesuar", icon: "📱", bg: "#dbeafe", accent: "#2563eb",
    brands: ["Apple", "Samsung", "Xiaomi", "Oppo", "Huawei", "Realme"],
    specs: (_b, s) => [["Garanti", warranty(s)], ["İthalatçı garantili", "Evet"]],
    items: [
      { n: "Akıllı Telefon 256 GB", art: "phone", min: 18999, max: 64999, colors: P.phone, specs: [["Depolama", "256 GB"], ["RAM", "8 GB"], ["Ekran", '6,7" AMOLED 120 Hz'], ["Kamera", "50 MP + 12 MP + 10 MP"], ["Batarya", "5000 mAh"]], desc: "Amiral gemisi performans, gece çekimlerinde net fotoğraflar ve tüm gün pil." },
      { n: "MagSafe Uyumlu Şeffaf Kılıf", art: "case", min: 149, max: 699, colors: [C.gumus, C.siyah, C.lila, C.mavi], desc: "Sararmaz şeffaf arka, kamera korumalı kenarlar." },
      { n: "Temperli Ekran Koruyucu 2'li", art: "box", min: 99, max: 349, sub: "9H · 2 adet", desc: "Kolay uygulama aparatı ile kabarcıksız montaj." },
      { n: "Kablosuz Kulaklık ANC", art: "earbuds", min: 1499, max: 8999, colors: [C.beyaz, C.siyah, C.lila], specs: [["ANC", "Aktif gürültü engelleme"], ["Pil", "8 + 30 saat"], ["Su dayanımı", "IPX4"]], desc: "Aktif gürültü engelleme, şeffaf mod ve kablosuz şarj kutusu." },
      { n: "Hızlı Şarj Adaptörü 33W", art: "charger", min: 299, max: 899, colors: [C.beyaz, C.siyah], desc: "PD 3.0 hızlı şarj, aşırı ısınma koruması." },
      { n: "Akıllı Saat AMOLED", art: "watch", min: 2999, max: 14999, colors: [C.siyah, C.gumus, C.pembe, C.yesil], specs: [["Ekran", '1,9" AMOLED'], ["Sensörler", "Nabız, SpO2, GPS"], ["Pil", "14 gün"]], desc: "100+ spor modu, uyku takibi ve dahili GPS." },
      { n: "Bluetooth Selfie Çubuğu Tripod", art: "selfie", min: 199, max: 599, colors: [C.siyah, C.beyaz], desc: "Uzaktan kumandalı, tripoda dönüşen selfie çubuğu." },
      { n: "Mıknatıslı Araç Telefon Tutucu", art: "holder", min: 149, max: 499, colors: [C.siyah, C.gumus], desc: "Havalandırmaya takılır, tek elle kullanım." },
    ],
  },
  {
    id: 10, name: "Ayakkabı", desc: "Spor, günlük ve klasik ayakkabı", icon: "👟", bg: "#f1f5f9", accent: "#ea580c",
    brands: ["Nike", "Adidas", "Puma", "Skechers", "New Balance", "Kinetix"],
    specs: (_b, s) => [["Taban", pick(["EVA", "Kauçuk", "Phylon"], s)], ["İç astar", "Tekstil"], ["Menşei", origin(s + 2)]],
    items: [
      { n: "Erkek Koşu Ayakkabısı", art: "runner", min: 1999, max: 5999, colors: P.shoe, sizes: SIZES.shoe, desc: "Hafif ve esnek taban, nefes alan file üst yüzey." },
      { n: "Unisex Günlük Sneaker", art: "sneaker", min: 1499, max: 4499, colors: P.shoe, sizes: SIZES.shoe, desc: "Klasik silüet, yastıklamalı iç taban." },
      { n: "Hakiki Deri Klasik Ayakkabı", art: "oxford", min: 1999, max: 4999, colors: P.leather, sizes: SIZES.shoe, desc: "El yapımı hakiki deri, kauçuk taban." },
      { n: "Eva Terlik", art: "slipper", min: 199, max: 599, colors: P.bright, sizes: SIZES.shoe, desc: "Su geçirmez, ultra hafif terlik." },
      { n: "Su Geçirmez Outdoor Bot", art: "boot", min: 2499, max: 6999, colors: [C.kahve, C.siyah, C.haki], sizes: SIZES.shoe, desc: "Su geçirmez membran, tırtıklı kaymaz taban." },
      { n: "Halı Saha Kramponu", art: "cleat", min: 999, max: 3499, colors: [C.siyah, C.beyaz, C.turuncu, C.mavi], sizes: SIZES.shoe, desc: "Suni çim için optimize edilmiş kısa çiviler." },
      { n: "Çocuk Cırtlı Spor Ayakkabı", art: "sneaker", min: 699, max: 1999, colors: P.bright, sizes: SIZES.kids, desc: "Kolay giyilen cırt bant, esnek taban." },
      { n: "Kadın Bantlı Sandalet", art: "sandal", min: 499, max: 1499, colors: [C.siyah, C.bej, C.kahve], sizes: SIZES.shoe.slice(0, 6), desc: "Yumuşak tabanlı, ayarlanabilir bantlı sandalet." },
    ],
  },
  {
    id: 11, name: "Ev & Yaşam", desc: "Mobilya, ev tekstili ve mutfak", icon: "🏠", bg: "#f5f5f4", accent: "#0f766e",
    brands: ["IKEA", "English Home", "Karaca", "Madame Coco", "Taç", "Bellona"],
    specs: (_b, s) => [["Menşei", origin(s)], ["Bakım", "Ürün etiketine göre"]],
    items: [
      { n: "Çift Kişilik Nevresim Takımı", art: "bedding", min: 799, max: 2499, colors: P.home, specs: [["Kumaş", "%100 Pamuk ranforce"], ["Ölçü", "200 × 220 cm"]], desc: "Yumuşak dokulu ranforce kumaş, 4 parça takım." },
      { n: "Porselen Yemek Takımı 24 Parça", art: "plates", min: 1999, max: 5999, colors: [C.lacivert, C.yesil, C.bej, C.antrasit], specs: [["Kişilik", "6"], ["Malzeme", "Porselen"]], desc: "Bulaşık makinesi ve mikrodalga uyumlu." },
      { n: "Granit Tencere Seti 7 Parça", art: "pot", min: 1999, max: 5999, colors: [C.antrasit, C.bej, C.bordo, C.mint], specs: [["Uyumluluk", "İndüksiyon dahil tüm ocaklar"]], desc: "Yapışmaz granit kaplama, cam kapaklı." },
      { n: "Çalışma Masası 120 cm", art: "desk", min: 1999, max: 4999, colors: P.wood, specs: [["Ölçü", "120 × 60 × 75 cm"]], desc: "Çekmeceli, metal ayaklı sağlam çalışma masası." },
      { n: "LED Masa Lambası Dimmerli", art: "lamp", min: 399, max: 1299, colors: [C.siyah, C.beyaz, C.mint], desc: "3 renk sıcaklığı, göz yormayan ışık." },
      { n: "Dokuma Halı 160×230", art: "rug", min: 1499, max: 5999, colors: [C.bej, C.gri, C.lacivert, C.bordo], specs: [["Ölçü", "160 × 230 cm"]], desc: "Kaymaz taban, makinede yıkanabilir." },
      { n: "Pamuklu Havlu Seti 4'lü", art: "towels", min: 399, max: 1199, colors: P.home, desc: "Yüksek emicilikli %100 pamuk havlu." },
      { n: "Ahşap Yemek Sandalyesi", art: "chair", min: 899, max: 2499, colors: P.wood, desc: "Masif kayın ayaklı, ergonomik oturum." },
    ],
  },
  {
    id: 12, name: "Spor", desc: "Fitness, outdoor ve takım sporları", icon: "⚽", bg: "#ccfbf1", accent: "#0d9488",
    brands: ["Nike", "Adidas", "Decathlon", "Under Armour", "Puma"],
    specs: (_b, s) => [["Garanti", "2 yıl"], ["Menşei", origin(s + 4)]],
    items: [
      { n: "Kaymaz Yoga Matı 8 mm", art: "yogamat", min: 299, max: 999, colors: P.sport, specs: [["Kalınlık", "8 mm"], ["Ölçü", "183 × 61 cm"]], desc: "Çift taraflı kaymaz yüzey, taşıma askısı hediye." },
      { n: "Dambıl Seti 2 × 5 kg", art: "dumbbell", min: 499, max: 1499, colors: [C.siyah, C.mavi, C.pembe], desc: "Neopren kaplı, yuvarlanmayan altıgen form." },
      { n: "Katlanır Koşu Bandı", art: "treadmill", min: 9999, max: 24999, colors: [C.siyah], specs: [["Motor", "2,5 HP"], ["Hız", "1-14 km/s"], ["Eğim", "Manuel 3 kademe"]], desc: "Katlanabilir, amortisörlü koşu yüzeyi." },
      { n: "Futbol Topu No:5", art: "football", min: 299, max: 1299, colors: [C.beyaz], desc: "Termal yapıştırma, maç kalitesinde top." },
      { n: "Paslanmaz Termos 1 L", art: "thermos", min: 399, max: 1199, colors: P.sport, specs: [["Sıcak tutma", "24 saat"], ["Soğuk tutma", "48 saat"]], desc: "Çift cidarlı vakum yalıtım, sızdırmaz kapak." },
      { n: "Spor Çantası 40 L", art: "sportbag", min: 499, max: 1499, colors: P.sport, desc: "Ayakkabı bölmeli, su itici kumaş." },
      { n: "Direnç Bandı Seti 5'li", art: "bands", min: 149, max: 449, colors: P.sport, desc: "5 farklı direnç seviyesi, taşıma çantalı." },
      { n: "Bisiklet Kaskı", art: "helmet", min: 599, max: 1999, colors: [C.siyah, C.beyaz, C.mavi, C.kirmizi], sizes: ["S", "M", "L"], desc: "Hafif EPS gövde, ayarlanabilir başlık." },
    ],
  },
  {
    id: 13, name: "Anne & Bebek", desc: "Bebek bakımı, beslenme ve giyim", icon: "🍼", bg: "#fce7f3", accent: "#be185d",
    brands: ["Pampers", "Prima", "Johnson's", "Chicco", "Mothercare"],
    specs: () => [["Dermatolojik test", "Test edilmiştir"], ["Menşei", "Türkiye"]],
    items: [
      { n: "Bebek Bezi 4 Numara 50'li", art: "bag", min: 399, max: 899, sub: "4 Numara · 50 adet", desc: "12 saate kadar kuruluk, ıslaklık göstergeli." },
      { n: "Islak Mendil 3 × 56", art: "wipes", min: 99, max: 249, sub: "3 × 56 yaprak", desc: "%99 su, parfümsüz ve alkolsüz." },
      { n: "Antikolik Biberon 250 ml", art: "babybottle", min: 199, max: 549, colors: P.baby, desc: "Gaz sancısını azaltan valf sistemi, BPA içermez." },
      { n: "Göz Yakmayan Bebek Şampuanı", art: "bottle", min: 99, max: 249, sub: "500 ml", desc: "Hipoalerjenik formül, göz yakmaz." },
      { n: "Emzirme Yastığı", art: "pillow", min: 399, max: 999, colors: P.baby, desc: "Fermuarlı yıkanabilir kılıf, ergonomik form." },
      { n: "Travel Sistem Bebek Arabası", art: "stroller", min: 5999, max: 19999, colors: [C.antrasit, C.bej, C.lacivert], specs: [["Ağırlık", "9,8 kg"], ["Yaş", "0-4 yaş"]], desc: "Tek elle katlanır, ana kucağı dahil." },
      { n: "Aktivite Oyun Halısı", art: "playmat", min: 699, max: 1999, colors: P.baby, desc: "Asılı oyuncaklar, müzikli piyano pedi." },
      { n: "Ortodontik Emzik 2'li", art: "pacifier", min: 99, max: 299, colors: P.baby, sizes: ["0-6 Ay", "6-18 Ay"], desc: "Silikon, damak gelişimini destekleyen form." },
    ],
  },
  {
    id: 14, name: "Kozmetik", desc: "Cilt bakımı, makyaj ve parfüm", icon: "💄", bg: "#fdf2f8", accent: "#9d174d",
    brands: ["L'Oréal", "Nivea", "The Ordinary", "Maybelline", "Garnier", "Bioderma"],
    specs: () => [["Cilt tipi", "Tüm cilt tipleri"], ["Hayvan testi", "Yapılmamıştır"]],
    items: [
      { n: "Nemlendirici Yüz Kremi 50 ml", art: "jar", min: 199, max: 799, sub: "50 ml", desc: "Hyalüronik asitli, 48 saat nem." },
      { n: "Güneş Kremi SPF50+", art: "tube", min: 249, max: 799, sub: "SPF 50+ · 50 ml", desc: "Geniş spektrum UVA/UVB koruması, iz bırakmaz." },
      { n: "Hacim Veren Maskara", art: "mascara", min: 149, max: 449, colors: [C.siyah, C.lacivert, C.kahve], desc: "Topaklanmayan fırça, 24 saat kalıcılık." },
      { n: "Arındırıcı Yüz Temizleme Jeli", art: "pump", min: 149, max: 499, sub: "200 ml", desc: "Sabunsuz, pH dengeli temizleyici." },
      { n: "Argan Saç Bakım Yağı", art: "dropper", min: 199, max: 599, sub: "100 ml", desc: "Elektriklenmeyi önler, parlaklık verir." },
      { n: "Eau de Parfum 50 ml", art: "perfume", min: 999, max: 3999, colors: [C.pembe, C.sari, C.lila, C.acikMavi], desc: "Çiçeksi ve odunsu notalar, kalıcı koku." },
      { n: "Renkli Dudak Balmı", art: "lipbalm", min: 79, max: 249, colors: [C.pembe, C.kirmizi, C.bordo, C.bej], desc: "Shea yağlı, SPF15 korumalı." },
      { n: "Niacinamide %10 Serum", art: "dropper", min: 249, max: 699, sub: "30 ml", desc: "Gözenek görünümünü azaltır, cilt tonunu eşitler." },
    ],
  },
  {
    id: 15, name: "Süpermarket", desc: "Gıda, içecek ve temizlik", icon: "🛒", bg: "#fef3c7", accent: "#16a34a",
    brands: ["Ülker", "Pınar", "Sütaş", "Eti", "Torku", "Migros"],
    specs: () => [["Saklama", "Serin ve kuru yerde"], ["Menşei", "Türkiye"]],
    items: [
      { n: "Natürel Sızma Zeytinyağı 1 L", art: "bottle", min: 349, max: 599, sub: "1 litre", desc: "Erken hasat, soğuk sıkım." },
      { n: "Filtre Kahve 250 g", art: "bag", min: 149, max: 349, sub: "250 g", desc: "Orta kavrum, çikolatamsı notalar." },
      { n: "Burgu Makarna 500 g × 5", art: "bag", min: 99, max: 199, sub: "5 × 500 g", desc: "%100 durum buğdayı." },
      { n: "Tam Yağlı Süt 1 L × 6", art: "carton", min: 199, max: 349, sub: "6 × 1 L", desc: "UHT, doğal kalsiyum kaynağı." },
      { n: "Sütlü Çikolata 80 g", art: "bar", min: 29, max: 69, sub: "80 g", desc: "Bol sütlü, pürüzsüz kıvam." },
      { n: "Tuvalet Kâğıdı 32'li", art: "rolls", min: 249, max: 449, sub: "32 rulo · 3 katlı", desc: "3 katlı, ekstra yumuşak." },
      { n: "Sıvı Bulaşık Deterjanı 1,5 L", art: "bottle", min: 79, max: 179, sub: "1,5 L", desc: "Yağ sökücü formül, limon kokulu." },
      { n: "Baldo Pirinç 2,5 kg", art: "bag", min: 149, max: 299, sub: "2,5 kg", desc: "Taneli pilavlar için seçilmiş baldo." },
    ],
  },
  {
    id: 16, name: "Yapı Market", desc: "El aletleri, boya ve hırdavat", icon: "🛠️", bg: "#e5e7eb", accent: "#ca8a04",
    brands: ["Bosch", "Makita", "Dewalt", "Stanley", "Dremel"],
    specs: (_b, s) => [["Garanti", warranty(s)], ["Menşei", origin(s + 6)]],
    items: [
      { n: "Akülü Darbeli Matkap 18V", art: "drill", min: 2499, max: 7999, colors: [C.mavi, C.yesil, C.sari], specs: [["Voltaj", "18 V"], ["Tork", "60 Nm"], ["Akü", "2 × 2.0 Ah"]], desc: "Çift akülü, şarj cihazı ve taşıma çantası dahil." },
      { n: "Tornavida Uç Seti 32 Parça", art: "screwdrivers", min: 249, max: 799, colors: [C.sari, C.kirmizi, C.mavi], desc: "Krom vanadyum çelik, manyetik tutucu." },
      { n: "Boya Rulosu Seti", art: "paintroller", min: 99, max: 299, colors: [C.beyaz, C.sari], desc: "Tava, rulo ve fırça içeren set." },
      { n: "Alüminyum Su Terazisi 60 cm", art: "level", min: 149, max: 449, colors: [C.sari, C.kirmizi], desc: "3 libelli, darbeye dayanıklı gövde." },
      { n: "Nitril Kaplı İş Eldiveni", art: "gloves", min: 49, max: 149, colors: [C.antrasit, C.turuncu], sizes: ["8", "9", "10"], desc: "Yağa ve aşınmaya dayanıklı." },
      { n: "Elektrik Kablosu 3×1,5 10 m", art: "reel", min: 199, max: 499, colors: [C.beyaz, C.siyah], desc: "TSE belgeli, bakır iletken." },
      { n: "LED Ampul 9W 4'lü", art: "bulb", min: 99, max: 249, colors: [C.beyaz], desc: "806 lümen, A+ enerji sınıfı." },
      { n: "Profesyonel Silikon Tabancası", art: "caulkgun", min: 99, max: 349, colors: [C.kirmizi, C.mavi, C.sari], desc: "Damla yapmayan baskı mekanizması." },
    ],
  },
  {
    id: 17, name: "Oto", desc: "Araç bakım ve aksesuar", icon: "🚗", bg: "#e2e8f0", accent: "#dc2626",
    brands: ["Michelin", "Castrol", "Bosch", "Mobil", "Shell"],
    specs: (_b, s) => [["Uyumluluk", "Tüm binek araçlar"], ["Menşei", origin(s + 8)]],
    items: [
      { n: "Tam Sentetik Motor Yağı 5W-30 4 L", art: "jerrycan", min: 899, max: 1999, sub: "5W-30 · 4 L", desc: "Yüksek performans, uzun değişim aralığı." },
      { n: "Muz Tipi Silecek Takımı", art: "wiper", min: 299, max: 899, colors: [C.siyah], desc: "Sessiz ve çizgisiz silme, tüm mevsim." },
      { n: "Lastik Tamir Kiti", art: "box", min: 249, max: 699, sub: "Kompresörlü", desc: "Kompresör ve sızdırmazlık sıvısı içerir." },
      { n: "Cilalı Araç Şampuanı 1 L", art: "bottle", min: 149, max: 349, sub: "1 litre", desc: "Yüzeyde koruyucu film tabakası bırakır." },
      { n: "Mıknatıslı Telefon Tutucu", art: "holder", min: 149, max: 449, colors: [C.siyah, C.gumus], desc: "Torpidoya veya havalandırmaya montaj." },
      { n: "Akü Takviye Cihazı 1000A", art: "jumpstarter", min: 1999, max: 4999, colors: [C.siyah, C.sari], desc: "Powerbank özellikli, LED fenerli." },
      { n: "Oto Koltuk Kılıfı Seti", art: "seatcover", min: 999, max: 2999, colors: [C.siyah, C.bej, C.gri], desc: "Airbag uyumlu, deri görünümlü kılıf." },
      { n: "Katlanır Bagaj Düzenleyici", art: "box", min: 299, max: 799, sub: "3 bölmeli", desc: "Kaymaz taban, katlanabilir yapı." },
    ],
  },
];

// ---------------------------------------------------------------- marka renkleri (ambalajlar için)

const BRAND_PALETTE = ["#dc2626", "#2563eb", "#16a34a", "#ea580c", "#7c3aed", "#0891b2", "#be123c", "#1e3a8a", "#ca8a04", "#0f766e", "#9333ea", "#b91c1c"];
const brandColor = (b: string) => BRAND_PALETTE[hashStr(b) % BRAND_PALETTE.length];
const BOOK_COLORS = ["#7f1d1d", "#1e3a8a", "#14532d", "#3f3f46", "#78350f", "#581c87", "#0f766e", "#9a3412"];

// ---------------------------------------------------------------- satıcılar

export const SELLERS: Seller[] = [
  { id: 1, name: "KapıdaMart", rating: 9.6, followers: 182000, official: true },
  { id: 2, name: "TeknoDünya", rating: 9.2, followers: 45800 },
  { id: 3, name: "Moda Durağı", rating: 8.9, followers: 31200 },
  { id: 4, name: "Kitapsever", rating: 9.5, followers: 22400 },
  { id: 5, name: "EvimGüzel", rating: 9.0, followers: 18700 },
  { id: 6, name: "SporPlus", rating: 8.8, followers: 12900 },
  { id: 7, name: "Minikler Bebe", rating: 9.3, followers: 15600 },
  { id: 8, name: "Usta Hırdavat", rating: 9.1, followers: 8400 },
];
const CAT_SELLERS: Record<number, number[]> = {
  1: [1, 2], 2: [1, 3], 3: [1, 4], 4: [1, 7], 5: [1, 5, 8], 6: [1, 5], 7: [1, 2], 8: [1, 2], 9: [1, 2],
  10: [1, 3, 6], 11: [1, 5], 12: [1, 6], 13: [1, 7], 14: [1, 3], 15: [1], 16: [1, 8], 17: [1, 8],
};

// ---------------------------------------------------------------- kategoriler

export const CATEGORIES: Category[] = CATS.map((c) => ({
  id: c.id,
  categoryName: c.name,
  description: c.desc,
  icon: c.icon,
  color: c.bg,
  imageUrl: media(`c/${c.id}.svg`),
  isActive: true,
}));

// ---------------------------------------------------------------- yorumlar

const REVIEW_GENERAL = [
  ["Beklediğim gibi", "Kargo hızlı geldi, ürün açıklamayla birebir aynı."],
  ["Fiyat/performans ürünü", "Bu fiyata gayet başarılı, gönül rahatlığıyla tavsiye ederim."],
  ["İkinci kez aldım", "İlkinden çok memnun kaldığım için tekrar sipariş verdim, kalite aynı."],
  ["Paketleme özenliydi", "Ürün sağlam ve özenli paketlenmişti, satıcıya teşekkürler."],
  ["Hediye olarak aldım", "Hediye ettim, çok beğenildi. Kutusu da şık."],
  ["Hızlı teslimat", "Sabah sipariş verdim, ertesi gün elimdeydi."],
  ["Tam bir fırsat", "Kampanyada yakaladım, piyasaya göre çok uygun."],
  ["Fena değil", "İşimi görüyor ama ambalajı biraz özensizdi, bir puan ondan kırdım."],
  ["Kesinlikle öneririm", "Uzun süredir kullanıyorum, hiçbir sorun yaşamadım."],
  ["Fotoğraftaki gibi", "Görselle aynı, renk ve boyut tam beklediğim gibi."],
] as const;
const REVIEW_BY_CAT: Record<number, readonly (readonly [string, string])[]> = {
  1: [["Ses kalitesi çok iyi", "Baslar dolgun, yüksek seste bile cızırtı yok."], ["Kurulumu kolay", "Kutudan çıkarıp 5 dakikada kurdum, uygulaması da pratik."]],
  2: [["Kalıbı tam oturdu", "Normal bedenimi aldım, tam oldu. Kumaşı da kaliteli."], ["Yıkamada çekmedi", "Birkaç kez yıkadım, rengi ve formu bozulmadı."], ["Bir beden büyük alın", "Kalıbı biraz dar, bir üst beden almanızı öneririm."]],
  3: [["Baskı kalitesi güzel", "Kâğıdı göz yormuyor, çevirisi de akıcı."], ["Tek solukta okudum", "Herkesin okuması gereken bir eser, baskısı da temiz."]],
  4: [["Çocuğum bayıldı", "Saatlerce oynuyor, parçaları sağlam ve kaliteli."], ["Eğitici ve eğlenceli", "Hem oynuyor hem öğreniyor, çok memnunuz."]],
  5: [["Bahçe için ideal", "Sağlam yapılı, bir sezon kullandım sorun yok."]],
  6: [["Kedim çok sevdi", "Seçici bir kedim var ama bunu severek yedi."], ["Köpeğim bayıldı", "Dayanıklı, kolay kolay parçalanmıyor."]],
  7: [["Akordu iyi tutuyor", "Başlangıç için harika, sesi de çok güzel."]],
  8: [["Ofis için ideal", "Sessiz ve hızlı çalışıyor, kurulumu kolay."]],
  9: [["Pil ömrü harika", "Yoğun kullanımda bile akşamı rahat çıkarıyor."], ["Kamera çok iyi", "Gece çekimleri bile net, ekranı da çok canlı."]],
  10: [["Çok rahat", "Gün boyu giydim, hiç vurma yapmadı."], ["Numarası tam", "Kendi numaramı aldım, tam oldu."], ["Yarım numara büyük alın", "Kalıbı biraz dar, yarım numara büyük almanızı öneririm."]],
  11: [["Evime çok yakıştı", "Rengi fotoğraftakiyle aynı, kalitesi de çok iyi."], ["Yıkamada sorun yok", "Makinede yıkadım, tüylenme yapmadı."]],
  12: [["Antrenman için ideal", "Kaliteli malzeme, kaymıyor ve sağlam."]],
  13: [["Bebeğim rahat ediyor", "Hiç pişik yapmadı, gece boyu kuru kalıyor."], ["Güvenle kullanıyoruz", "Malzemesi kaliteli, temizlemesi kolay."]],
  14: [["Cildime çok iyi geldi", "Hassas cildim var, hiç tahriş etmedi."], ["Kokusu harika", "Kalıcılığı çok iyi, akşama kadar hissediliyor."]],
  15: [["Tazeydi", "Son kullanma tarihi uzun, ürün taze geldi."], ["Her ay alıyorum", "Market fiyatından daha uygun, kapıya kadar geliyor."]],
  16: [["Sağlam alet", "Profesyonel işlerde bile rahatlıkla kullanılabilir."]],
  17: [["Aracıma tam uydu", "Montajı kolay, kalitesi beklediğimden iyi."]],
};
const REVIEW_NAMES = ["Ayşe K.", "Mehmet T.", "Elif Y.", "Can D.", "Zeynep A.", "Burak S.", "Deniz M.", "Selin R.", "Emre G.", "Merve Ö.", "Kerem B.", "Gizem Ç.", "Onur P.", "Ece N.", "Hakan U.", "Buse Ş."];

function seedReviews(p: Product): Review[] {
  const pool = [...(REVIEW_BY_CAT[p.categoryId] ?? []), ...REVIEW_GENERAL];
  const n = 3 + Math.floor(rnd(p.id * 17) * 9);
  // Aynı üründe aynı yorum iki kez görünmesin: havuzu deterministik karıştırıp sırayla al.
  const order = pool.map((_, i) => i).sort((a, b) => rnd(p.id * 31 + a) - rnd(p.id * 31 + b));
  const out: Review[] = [];
  for (let i = 0; i < Math.min(n, pool.length); i++) {
    const seed = p.id * 100 + i;
    const [title, comment] = pool[order[i]];
    const roll = rnd(seed + 1);
    const rating = title.startsWith("Fena") || title.includes("büyük al") ? 3 + Math.floor(roll * 2) : roll < 0.62 ? 5 : roll < 0.9 ? 4 : 3;
    const color = p.colors?.length ? pick(p.colors, seed + 4).name : undefined;
    const size = p.sizes?.length ? pick(p.sizes, seed + 5) : undefined;
    out.push({
      id: p.id * 100 + i + 1,
      productId: p.id,
      rating,
      title,
      comment,
      userName: pick(REVIEW_NAMES, seed + 2),
      createdAt: new Date(Date.UTC(2026, 10, 25) - Math.floor(rnd(seed + 3) * 120) * 86400000).toISOString(),
      helpful: Math.floor(rnd(seed + 6) * 40),
      verified: rnd(seed + 7) > 0.1,
      variant: [color, size && `Beden: ${size}`].filter(Boolean).join(" · ") || undefined,
    });
  }
  return out;
}

export function averageRating(reviews: Review[]): number {
  if (!reviews.length) return 0;
  return Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10;
}

// ---------------------------------------------------------------- ürünler

/** Görsel üretimi için iç kayıt: ürün id → renk başına çizim tanımı */
export const ART_SPECS = new Map<number, ArtSpec[]>();
const REVIEWS = new Map<number, Review[]>();

export function reviewsForProduct(productId: number): Review[] {
  return REVIEWS.get(productId) ?? [];
}

function buildProducts(): Product[] {
  const out: Product[] = [];
  let id = 1;
  for (const cat of CATS) {
    const sellers = CAT_SELLERS[cat.id];
    for (let i = 0; i < 24; i++) {
      const item = cat.items[i % cat.items.length];
      const round = Math.floor(i / cat.items.length);
      const brand = cat.brands[(i % cat.items.length + round * 2) % cat.brands.length];
      const seed = id * 9973 + cat.id * 13;

      // Fiyat ürünün kendi aralığında; marka ve tura göre küçük farklar.
      const listPrice = retail(item.min + rnd(seed) * (item.max - item.min));
      const discountRoll = rnd(seed + 3);
      const discount = discountRoll > 0.62 ? 5 + Math.round(rnd(seed + 4) * 8) * 5 : 0; // 5..45, beşin katları
      const price = round2(Math.round(listPrice * (100 - discount)) / 100);

      const colors = item.colors ? rotate(item.colors, Math.floor(rnd(seed + 8) * item.colors.length)).slice(0, Math.min(item.colors.length, 2 + Math.floor(rnd(seed + 9) * 3))) : undefined;
      const isBook = item.art === "book";
      const productName = isBook ? `${item.n} – ${item.author}` : `${brand} ${item.n}`;

      const baseColor = isBook ? BOOK_COLORS[(i + cat.id) % BOOK_COLORS.length] : colors?.[0]?.hex ?? brandColor(brand);
      const specFor = (hexc: string): ArtSpec => ({
        art: item.art,
        color: hexc,
        accent: isBook ? "#fbbf24" : colors ? cat.accent : pickAccent(brand),
        bg: cat.bg,
        brand,
        label: isBook ? item.n : item.n.replace(/\s\d.*$/, "").slice(0, 34),
        sub: isBook ? item.author : item.sub,
      });
      const variants = colors?.map((c) => specFor(c.hex)) ?? [specFor(baseColor)];
      ART_SPECS.set(id, variants);

      const images = [0, 1, 2, 3].map((v) => media(`p/${id}-${v}.svg`));
      const seller = SELLERS.find((s) => s.id === sellers[Math.floor(rnd(seed + 10) * sellers.length)])!;
      const stockRoll = rnd(seed + 5);

      const specs: [string, string][] = [
        ["Marka", brand],
        ...(item.author ? ([["Yazar", item.author]] as [string, string][]) : []),
        ["Ürün kodu", `KM${String(id).padStart(6, "0")}`],
        ...(item.specs ?? []),
        ...cat.specs(brand, seed),
      ];

      const p: Product = {
        id,
        productName,
        brand,
        unitPrice: listPrice,
        price,
        rating: 0,
        reviewCount: 0,
        unitInStock: stockRoll > 0.94 ? 0 : stockRoll > 0.85 ? 1 + Math.floor(rnd(seed + 6) * 9) : Math.floor(15 + rnd(seed + 6) * 200),
        quantityPerUnit: item.sub ?? (item.sizes ? "1 adet" : isBook ? "1 kitap" : "1 adet"),
        categoryId: cat.id,
        categoryName: cat.name,
        description:
          (item.desc ?? `${item.n}${item.author ? `, ${item.author}` : ""} — ${brand} kalitesiyle.`) +
          (isBook ? ` ${brand} baskısı.` : ""),
        imageUrl: images[0],
        images,
        colors,
        sizes: item.sizes ? [...item.sizes] : undefined,
        specs: specs.map(([label, value]) => ({ label, value })),
        seller,
        soldCount: Math.floor(rnd(seed + 11) ** 2 * 12000) + 15,
        favoriteCount: Math.floor(rnd(seed + 12) ** 2 * 25000) + 40,
        isNew: rnd(seed + 13) > 0.85,
        fastDelivery: rnd(seed + 14) > 0.35,
        freeShipping: price >= FREE_SHIPPING_LIMIT,
        discount,
        isActive: true,
      };
      const reviews = seedReviews(p);
      REVIEWS.set(id, reviews);
      p.rating = averageRating(reviews);
      p.reviewCount = reviews.length;
      out.push(p);
      id += 1;
    }
  }
  return out;
}

function rotate<T>(arr: readonly T[], k: number): T[] {
  return [...arr.slice(k), ...arr.slice(0, k)];
}
function pickAccent(brand: string) {
  // Ambalajlarda marka rengiyle zıt, okunabilir bir ikincil renk
  const b = brandColor(brand);
  return BRAND_PALETTE[(BRAND_PALETTE.indexOf(b) + 5) % BRAND_PALETTE.length];
}

export const FREE_SHIPPING_LIMIT = 250;
export const SHIPPING_FEE = 39.9;

export const PRODUCTS: Product[] = buildProducts();

/** Görsel: ürünün belirli renk varyantının ilk görseli */
export const colorImage = (productId: number, colorIndex: number) =>
  colorIndex === 0 ? media(`p/${productId}-0.svg`) : media(`p/${productId}-0-c${colorIndex}.svg`);

// ---------------------------------------------------------------- kampanyalar

type CampaignDef = Campaign & { products: number[]; bg: string };
const firstOf = (catId: number, k: number) => (catId - 1) * 24 + 1 + k;

const CAMPAIGN_DEFS: CampaignDef[] = [
  { id: 1, title: "Elektronikte süper fiyat", subtitle: "Seçili TV ve ses sistemlerinde %25'e varan indirim", discount: 25, buttonText: "İncele", buttonHref: "/shop?categoryId=1", isActive: true, timeLeft: "2 gün", products: [firstOf(1, 0), firstOf(1, 1), firstOf(1, 2)], bg: "#312e81", backgroundColor: "#312e81" },
  { id: 2, title: "Moda haftası", subtitle: "Yeni sezon giyimde %40'a varan indirim", discount: 40, buttonText: "Alışverişe başla", buttonHref: "/shop?categoryId=2", isActive: true, products: [firstOf(2, 2), firstOf(2, 4), firstOf(2, 0)], bg: "#9d174d", backgroundColor: "#9d174d" },
  { id: 3, title: "Ev & yaşam fırsatları", subtitle: "Mutfak ve ev tekstilinde sepette ek indirim", discount: 20, buttonText: "Keşfet", buttonHref: "/shop?categoryId=11", isActive: true, products: [firstOf(11, 2), firstOf(11, 1), firstOf(11, 4)], bg: "#0f766e", backgroundColor: "#0f766e" },
  { id: 4, title: "Kozmetik fest", subtitle: "Cilt bakımında 3 al 2 öde", discount: 30, buttonText: "Ürünleri gör", buttonHref: "/shop?categoryId=14", isActive: true, products: [firstOf(14, 0), firstOf(14, 7), firstOf(14, 5)], bg: "#831843", backgroundColor: "#831843" },
  { id: 5, title: "Süpermarket sepeti", subtitle: "250 ₺ üzeri alışverişte kargo bedava", discount: 15, buttonText: "Sepeti doldur", buttonHref: "/shop?categoryId=15", isActive: true, products: [firstOf(15, 0), firstOf(15, 3), firstOf(15, 1)], bg: "#166534", backgroundColor: "#166534" },
  { id: 6, title: "Spor & outdoor", subtitle: "Fitness ekipmanlarında net indirim", discount: 18, buttonText: "İncele", buttonHref: "/shop?categoryId=12", isActive: true, products: [firstOf(12, 0), firstOf(12, 1), firstOf(12, 4)], bg: "#115e59", backgroundColor: "#115e59" },
  { id: 7, title: "Telefon günleri", subtitle: "Akıllı saat ve kulaklıkta kaçırılmayacak fiyatlar", discount: 12, buttonText: "Telefonlar", buttonHref: "/shop?categoryId=9", isActive: true, products: [firstOf(9, 0), firstOf(9, 5), firstOf(9, 3)], bg: "#1e3a8a", backgroundColor: "#1e3a8a" },
  { id: 8, title: "Anne & bebek", subtitle: "Bebek bezinde koli fiyatı", discount: 22, buttonText: "Alışveriş", buttonHref: "/shop?categoryId=13", isActive: true, products: [firstOf(13, 5), firstOf(13, 0), firstOf(13, 2)], bg: "#9f1239", backgroundColor: "#9f1239" },
];

export const CAMPAIGNS: Campaign[] = CAMPAIGN_DEFS.map((c) => {
  const out: Campaign & Partial<CampaignDef> = { ...c, imageUrl: media(`b/${c.id}.svg`) };
  delete out.products;
  delete out.bg;
  return out;
});

/** scripts/gen-media.ts için: afiş ve kategori görsellerinin çizim tanımları */
export function bannerSpecs() {
  return {
    campaigns: CAMPAIGN_DEFS.map((c) => ({ id: c.id, bg: c.bg, items: c.products.map((pid) => ART_SPECS.get(pid)![0]) })),
    categories: CATS.map((c) => ({ id: c.id, bg: c.bg, items: [(c.id - 1) * 24 + 1, (c.id - 1) * 24 + 2].map((pid) => ART_SPECS.get(pid)![0]) })),
  };
}

// ---------------------------------------------------------------- sorgu

export type ProductQuery = {
  pageNumber: number;
  pageSize: number;
  sortBy: string;
  sortOrder: string;
  categoryId?: number;
  searchTerm?: string;
  minPrice?: number;
  maxPrice?: number;
  brands?: string[];
  minRating?: number;
  inStock?: boolean;
  discounted?: boolean;
  fastDelivery?: boolean;
  freeShipping?: boolean;
  ids?: number[];
  /** Yalnızca yönetim paneli: pasif ürünleri de getir */
  includeInactive?: boolean;
};

/** Türkçe karakterleri sadeleştirir: "Çanta" araması "canta" ile de bulunur. */
export function normalize(s: string) {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function filterProducts(all: Product[], q: ProductQuery): Product[] {
  let rows = q.includeInactive ? [...all] : all.filter((p) => p.isActive !== false);
  if (q.ids?.length) rows = rows.filter((p) => q.ids!.includes(p.id));
  if (q.categoryId) rows = rows.filter((p) => p.categoryId === q.categoryId);
  if (q.searchTerm) {
    // Her kelime ad, marka, kategori veya açıklamada geçmeli.
    const terms = normalize(q.searchTerm).split(/\s+/).filter(Boolean);
    rows = rows.filter((p) => {
      const hay = normalize(`${p.productName} ${p.brand ?? ""} ${p.categoryName ?? ""} ${p.description ?? ""}`);
      return terms.every((t) => hay.includes(t));
    });
  }
  if (q.brands?.length) rows = rows.filter((p) => q.brands!.includes(p.brand ?? ""));
  // Kullanıcı ekranda indirimli fiyatı görür; filtre ve sıralama da onu kullanır.
  if (q.minPrice != null) rows = rows.filter((p) => p.price >= q.minPrice!);
  if (q.maxPrice != null) rows = rows.filter((p) => p.price <= q.maxPrice!);
  if (q.minRating) rows = rows.filter((p) => p.rating >= q.minRating!);
  if (q.inStock) rows = rows.filter((p) => p.unitInStock > 0);
  if (q.discounted) rows = rows.filter((p) => (p.discount ?? 0) > 0);
  if (q.fastDelivery) rows = rows.filter((p) => p.fastDelivery);
  if (q.freeShipping) rows = rows.filter((p) => p.price >= FREE_SHIPPING_LIMIT);
  const dir = q.sortOrder === "desc" ? -1 : 1;
  const key = (p: Product): string | number =>
    q.sortBy === "productName" ? p.productName
    : q.sortBy === "price" ? p.price
    : q.sortBy === "discount" ? (p.discount ?? 0)
    : q.sortBy === "rating" ? p.rating * 1000 + p.reviewCount
    : q.sortBy === "bestseller" ? (p.soldCount ?? 0)
    : q.sortBy === "newest" ? (p.isNew ? 1e6 : 0) + p.id
    : p.id;
  // "Önerilen" sıralamada arama varsa, terimler isimde geçen ürünler öne alınır (alaka).
  const terms = q.searchTerm && (!q.sortBy || q.sortBy === "id") ? normalize(q.searchTerm).split(/\s+/).filter(Boolean) : [];
  const relevance = (p: Product) => (terms.length && !terms.every((t) => normalize(p.productName).includes(t)) ? 1 : 0);
  return rows.sort((a, b) => {
    const r = relevance(a) - relevance(b);
    if (r) return r;
    const av = key(a);
    const bv = key(b);
    const c = typeof av === "string" ? av.localeCompare(String(bv), "tr") : av - Number(bv);
    return c * dir || a.id - b.id;
  });
}

/** Filtre paneli için: mevcut sonuç kümesindeki marka sayıları ve fiyat aralığı */
export function facets(rows: Product[]) {
  const brands = new Map<string, number>();
  for (const p of rows) brands.set(p.brand ?? "", (brands.get(p.brand ?? "") ?? 0) + 1);
  const prices = rows.map((p) => p.price);
  return {
    brands: [...brands].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "tr")),
    minPrice: prices.length ? Math.floor(Math.min(...prices)) : 0,
    maxPrice: prices.length ? Math.ceil(Math.max(...prices)) : 0,
  };
}

export function paginate<T>(rows: T[], pageNumber: number, pageSize: number) {
  const totalElements = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / pageSize));
  const page = Math.min(Math.max(1, pageNumber), totalPages);
  const start = (page - 1) * pageSize;
  const content = rows.slice(start, start + pageSize);
  return {
    content,
    totalElements,
    totalPages,
    number: page - 1,
    size: pageSize,
    first: page === 1,
    last: page >= totalPages,
  };
}
