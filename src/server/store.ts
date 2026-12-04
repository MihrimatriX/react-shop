import type {
  Address,
  AdminStats,
  CartDto,
  CartItemDto,
  Coupon,
  Favorite,
  NotificationItem,
  Order,
  OrderItem,
  PaymentMethod,
  Product,
  Review,
  SearchSuggestion,
  ShippingMethod,
  ShippingMethodId,
  UserSettings,
} from "../types/api";
import {
  CAMPAIGNS,
  CATEGORIES,
  FREE_SHIPPING_LIMIT,
  PRODUCTS,
  SHIPPING_FEE,
  averageRating,
  facets,
  filterProducts,
  normalize,
  paginate,
  reviewsForProduct,
  type ProductQuery,
} from "./catalog";

// Tüm veri süreç belleğinde; yeniden başlatmada sıfırlanır, tek instance'ta çalışır.
// Kalıcılık gerekirse bu modülün arkasına SQLite/Postgres konur, handle.ts değişmez.

export type DemoUser = {
  id: number;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  isEmailVerified: boolean;
  role?: "customer" | "admin";
};

type CartRow = { productId: number; quantity: number; color?: string; size?: string };

const users: DemoUser[] = [];
const tokens = new Map<string, number>();
const carts = new Map<number, CartRow[]>();
const cartCoupons = new Map<number, string>();
const addresses = new Map<number, Address[]>();
const payments = new Map<number, PaymentMethod[]>();
const favorites = new Map<number, number[]>();
const settings = new Map<number, UserSettings>();
const notifications = new Map<number, NotificationItem[]>();
const orders: { userId: number; order: Order }[] = [];
const extraReviews: Review[] = [];
const idempotency = new Map<string, Order>();
/** 3D Secure işlemleri: txId → { userId, code, verified } */
const threeDS = new Map<string, { userId: number; code: string; amount: number; token?: string; used?: boolean }>();

let nextUserId = 1;
let nextAddrId = 1;
let nextPayId = 1;
let nextOrderId = 1;
let nextNotifId = 1;
let nextReviewId = 100_000;

const nowIso = () => new Date().toISOString();
const daysAgo = (d: number, h = 0) => new Date(Date.now() - d * 86400000 - h * 3600000).toISOString();
const round2 = (n: number) => Math.round(n * 100) / 100;
const findProduct = (id: number) => PRODUCTS.find((p) => p.id === id);

// ---------------------------------------------------------------- kargo ve kupon

export const SHIPPING_METHODS: ShippingMethod[] = [
  { id: "standard", label: "Standart teslimat", description: "Yurtiçi Kargo ile adrese teslim", fee: SHIPPING_FEE, freeOver: FREE_SHIPPING_LIMIT, eta: "2-3 iş günü" },
  { id: "express", label: "Hızlı teslimat", description: "Saat 14:00'e kadar verilen siparişler ertesi gün kapında", fee: 89.9, eta: "Yarın" },
  { id: "pickup", label: "Teslimat noktası", description: "Size en yakın KapıdaMart noktasından teslim alın", fee: 0, eta: "2-4 iş günü" },
];

export const COUPONS: Coupon[] = [
  { code: "HOSGELDIN10", description: "İlk alışverişe %10 indirim (en az 500 ₺)", type: "percent", value: 10, minTotal: 500 },
  { code: "KAPIDA250", description: "2.000 ₺ ve üzeri alışverişte 250 ₺ indirim", type: "amount", value: 250, minTotal: 2000 },
  { code: "KARGOBEDAVA", description: "Tüm siparişlerde kargo bedava", type: "shipping", value: 0, minTotal: 0 },
];

function shippingFee(method: ShippingMethodId, subtotal: number, freeShipping: boolean) {
  const m = SHIPPING_METHODS.find((x) => x.id === method) ?? SHIPPING_METHODS[0];
  if (freeShipping && m.id !== "express") return 0;
  if (m.freeOver != null && subtotal >= m.freeOver) return 0;
  return m.fee;
}

function evalCoupon(code: string | undefined, subtotal: number) {
  if (!code) return { coupon: undefined };
  const c = COUPONS.find((x) => x.code === code.toUpperCase());
  if (!c) return { error: "Kupon kodu geçersiz." };
  if (subtotal < c.minTotal) return { error: `Bu kupon ${c.minTotal.toLocaleString("tr-TR")} ₺ ve üzeri sepetlerde geçerli.` };
  const discount = c.type === "percent" ? round2((subtotal * c.value) / 100) : c.type === "amount" ? c.value : 0;
  return { coupon: { code: c.code, description: c.description, discount, freeShipping: c.type === "shipping" } };
}

// ---------------------------------------------------------------- sepet

export const lineIdOf = (r: Pick<CartRow, "productId" | "color" | "size">) => `${r.productId}~${r.color ?? ""}~${r.size ?? ""}`;

function cartDto(userId: number): CartDto {
  const items: CartItemDto[] = (carts.get(userId) ?? []).flatMap((row) => {
    const p = findProduct(row.productId);
    if (!p) return [];
    return [{
      lineId: lineIdOf(row),
      productId: row.productId,
      productName: p.productName,
      productImageUrl: imageFor(p, row.color),
      color: row.color,
      size: row.size,
      listPrice: p.unitPrice,
      unitPrice: p.price,
      quantity: row.quantity,
      totalPrice: round2(p.price * row.quantity),
      unitInStock: p.unitInStock,
    }];
  });
  const totalAmount = round2(items.reduce((a, i) => a + i.totalPrice, 0));
  const savings = round2(items.reduce((a, i) => a + (i.listPrice - i.unitPrice) * i.quantity, 0));
  const ev = evalCoupon(cartCoupons.get(userId), totalAmount);
  const coupon = ev.coupon;
  const fee = items.length ? shippingFee("standard", totalAmount, !!coupon?.freeShipping) : 0;
  return {
    userId,
    items,
    totalItems: items.reduce((a, i) => a + i.quantity, 0),
    totalAmount,
    savings,
    coupon,
    couponError: ev.error,
    shippingFee: fee,
    freeShippingRemaining: Math.max(0, round2(FREE_SHIPPING_LIMIT - totalAmount)),
    grandTotal: round2(Math.max(0, totalAmount - (coupon?.discount ?? 0)) + fee),
  };
}

/** Seçilen renge ait görsel (yoksa varsayılan) */
function imageFor(p: Product, color?: string) {
  const i = color ? (p.colors?.findIndex((c) => c.name === color) ?? -1) : -1;
  if (i <= 0) return p.imageUrl;
  return p.imageUrl?.replace(/-0\.svg$/, `-0-c${i}.svg`);
}

function notify(userId: number, n: Omit<NotificationItem, "id" | "createdAt">) {
  const list = notifications.get(userId) ?? [];
  list.unshift({ ...n, id: nextNotifId++, createdAt: nowIso() });
  notifications.set(userId, list);
}

function orderItem(row: CartRow): OrderItem {
  const p = findProduct(row.productId)!;
  return {
    productId: row.productId,
    productName: p.productName,
    quantity: row.quantity,
    unitPrice: p.price,
    totalPrice: round2(p.price * row.quantity),
    productImageUrl: imageFor(p, row.color),
    color: row.color,
    size: row.size,
  };
}

const STATUS_NOTE: Record<string, string> = {
  pending: "Siparişiniz alındı",
  processing: "Satıcı siparişinizi hazırlıyor",
  shipped: "Kargoya verildi",
  delivered: "Teslim edildi",
  cancelled: "Sipariş iptal edildi",
  returnRequested: "İade talebi oluşturuldu",
};
const addEvent = (o: Order, status: string, at = nowIso(), note = STATUS_NOTE[status]) => {
  o.timeline = [...(o.timeline ?? []), { status, at, note }];
};

// ---------------------------------------------------------------- seed

function rnd(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function seed() {
  const demo: DemoUser = {
    id: nextUserId++,
    email: "demo@kapidamart.com",
    password: "demo123",
    firstName: "Demo",
    lastName: "Kullanıcı",
    isEmailVerified: true,
    role: "customer",
  };
  const admin: DemoUser = {
    id: nextUserId++,
    email: "admin@kapidamart.com",
    password: "admin123",
    firstName: "Mağaza",
    lastName: "Yöneticisi",
    isEmailVerified: true,
    role: "admin",
  };
  users.push(demo, admin);

  addresses.set(demo.id, [
    { id: nextAddrId++, userId: demo.id, title: "Ev", fullAddress: "Bağdat Cad. No:12 D:5", city: "İstanbul", district: "Kadıköy", postalCode: "34710", country: "Turkey", isDefault: true, phoneNumber: "0532 000 00 00" },
    { id: nextAddrId++, userId: demo.id, title: "İş", fullAddress: "Levent Mah. Büyükdere Cad. No:100", city: "İstanbul", district: "Beşiktaş", postalCode: "34330", country: "Turkey", isDefault: false, phoneNumber: "0212 000 00 00" },
  ]);
  payments.set(demo.id, [
    { id: nextPayId++, type: "CREDIT_CARD", cardHolderName: "DEMO KULLANICI", cardNumber: "**** **** **** 4242", expiryMonth: 12, expiryYear: 2028, isDefault: true },
    { id: nextPayId++, type: "CREDIT_CARD", cardHolderName: "DEMO KULLANICI", cardNumber: "**** **** **** 5454", expiryMonth: 6, expiryYear: 2029, isDefault: false },
  ]);
  favorites.set(demo.id, [3, 28, 51, 120, 200, 205]);
  carts.set(demo.id, [
    { productId: 5, quantity: 1, color: findProduct(5)?.colors?.[0]?.name },
    { productId: 26, quantity: 2, color: findProduct(26)?.colors?.[0]?.name, size: "M" },
  ]);
  settings.set(demo.id, { language: "tr", currency: "TRY", emailNotifications: true, smsNotifications: false, marketingEmails: true });

  const seedNotifs: [string, string, string, boolean][] = [
    ["Siparişiniz kargoya verildi", "KM-1001 numaralı siparişiniz yola çıktı.", "order", false],
    ["Sepetiniz sizi bekliyor", "Sepetinizdeki ürünlerde stok azalıyor.", "cart", false],
    ["Size özel kupon", "HOSGELDIN10 koduyla 500 ₺ üzeri alışverişte %10 indirim.", "campaign", false],
    ["Hoş geldiniz", "KapıdaMart hesabınız hazır.", "system", true],
    ["Yorum hatırlatması", "Teslim edilen ürünü puanlayın, diğer müşterilere yol gösterin.", "review", false],
    ["Kargo bedava", "250 ₺ üzeri siparişlerde kargo bizden.", "campaign", true],
  ];
  for (const [title, message, type, isRead] of seedNotifs.reverse()) notify(demo.id, { title, message, type, isRead });

  // Diğer müşteriler: yönetim panelindeki grafikler boş görünmesin diye son 30 güne yayılmış siparişler.
  const NAMES = [["Ayşe", "Kaya"], ["Mehmet", "Demir"], ["Elif", "Yıldız"], ["Can", "Aydın"], ["Zeynep", "Arslan"], ["Burak", "Şahin"], ["Selin", "Koç"], ["Emre", "Çelik"]];
  const customers = NAMES.map(([firstName, lastName], i) => {
    const u: DemoUser = { id: nextUserId++, email: `musteri${i + 1}@ornek.com`, password: crypto.randomUUID(), firstName, lastName, isEmailVerified: true, role: "customer" };
    users.push(u);
    addresses.set(u.id, [{ id: nextAddrId++, userId: u.id, title: "Ev", fullAddress: `Örnek Mah. ${i + 1}. Sok. No:${i + 3}`, city: ["İstanbul", "Ankara", "İzmir", "Bursa", "Antalya"][i % 5], district: "Merkez", postalCode: "00000", isDefault: true }]);
    payments.set(u.id, [{ id: nextPayId++, type: "CREDIT_CARD", cardHolderName: `${firstName} ${lastName}`.toUpperCase(), cardNumber: `**** **** **** ${1000 + i * 111}`, isDefault: true }]);
    return u;
  });

  const seedOrder = (userId: number, rows: CartRow[], status: string, ago: number, extra: Partial<Order> = {}) => {
    const id = nextOrderId++;
    const items = rows.filter((r) => findProduct(r.productId)).map(orderItem);
    const subtotal = round2(items.reduce((a, i) => a + i.totalPrice, 0));
    const fee = shippingFee("standard", subtotal, false);
    const createdAt = daysAgo(ago, 3);
    const o: Order = {
      id,
      orderNumber: `KM-${1000 + id}`,
      subtotal,
      shippingFee: fee,
      discountAmount: 0,
      totalAmount: round2(subtotal + fee),
      shippingMethod: "standard",
      status,
      items,
      shippingAddress: addresses.get(userId)![0],
      paymentMethod: payments.get(userId)![0],
      createdAt,
      customerName: (() => { const u = users.find((x) => x.id === userId)!; return `${u.firstName} ${u.lastName}`; })(),
      demoNextAction: ["delivered", "cancelled", "returnRequested"].includes(status) ? null : "DEMO_ADVANCE_FULFILLMENT",
      ...extra,
    };
    addEvent(o, "pending", createdAt);
    const flow = ["processing", "shipped", "delivered"];
    const upto = status === "cancelled" ? 0 : flow.indexOf(status) + 1;
    flow.slice(0, upto).forEach((s, k) => addEvent(o, s, daysAgo(Math.max(0, ago - (k + 1) * 0.8))));
    if (status === "shipped" || status === "delivered") {
      o.carrier = "Yurtiçi Kargo";
      o.trackingNumber = `TR${(7000000000 + id * 7919).toString()}TR`;
      o.shippedAt = daysAgo(Math.max(0, ago - 1.6));
      o.estimatedDeliveryAt = daysAgo(Math.max(-2, ago - 3));
    }
    if (status === "cancelled") addEvent(o, "cancelled", daysAgo(Math.max(0, ago - 0.3)), "Müşteri talebiyle iptal edildi");
    orders.push({ userId, order: o });
  };

  const variant = (pid: number, k: number): CartRow => {
    const p = findProduct(pid)!;
    return { productId: pid, quantity: 1 + (k % 2), color: p.colors?.[k % p.colors.length]?.name, size: p.sizes?.[(k + 2) % p.sizes.length] };
  };

  for (let k = 0; k < 64; k++) {
    const u = customers[k % customers.length];
    const ago = Math.floor(rnd(k) * 29);
    const n = 1 + Math.floor(rnd(k + 100) * 3);
    const rows = Array.from({ length: n }, (_, j) => variant(1 + Math.floor(rnd(k * 7 + j) * PRODUCTS.length), k + j));
    const roll = rnd(k + 300);
    const status = ago < 1 ? "pending" : ago < 3 ? (roll < 0.5 ? "processing" : "shipped") : roll < 0.08 ? "cancelled" : roll < 0.12 ? "returnRequested" : "delivered";
    seedOrder(u.id, rows, status, ago);
  }

  // Demo kullanıcının siparişleri: farklı durumları göstermek için.
  seedOrder(demo.id, [variant(5, 0), variant(53, 1)], "delivered", 12);
  seedOrder(demo.id, [variant(218, 0)], "shipped", 2);
  seedOrder(demo.id, [variant(40, 1), variant(339, 0)], "processing", 1);
}

seed();

// ---------------------------------------------------------------- erişim katmanı

export const db = {
  categories: () => CATEGORIES,
  campaigns: () => CAMPAIGNS.filter((c) => c.isActive !== false),
  product: findProduct,
  productsPage(q: ProductQuery) {
    const rows = filterProducts(PRODUCTS, q);
    // Marka sayıları, marka filtresi uygulanmadan hesaplanır ki kullanıcı başka markaları da seçebilsin.
    const forFacets = q.brands?.length ? filterProducts(PRODUCTS, { ...q, brands: undefined }) : rows;
    return { ...paginate(rows, q.pageNumber, q.pageSize), facets: facets(forFacets) };
  },
  featured() {
    return PRODUCTS.filter((p) => p.isActive !== false && p.unitInStock > 0 && ((p.discount ?? 0) >= 15 || p.id % 9 === 0)).slice(0, 24);
  },
  discounted() {
    return PRODUCTS.filter((p) => p.isActive !== false && (p.discount ?? 0) > 0 && p.unitInStock > 0)
      .sort((a, b) => (b.discount ?? 0) - (a.discount ?? 0) || a.id - b.id)
      .slice(0, 40);
  },
  bestsellers() {
    return [...PRODUCTS].filter((p) => p.isActive !== false).sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0)).slice(0, 24);
  },
  newArrivals() {
    return PRODUCTS.filter((p) => p.isActive !== false && p.isNew).slice(0, 24);
  },
  byCategory(categoryId: number) {
    return PRODUCTS.filter((p) => p.categoryId === categoryId);
  },
  /** Aynı kategoride, fiyatı yakın ürünler */
  related(productId: number) {
    const p = findProduct(productId);
    if (!p) return [];
    return PRODUCTS.filter((x) => x.categoryId === p.categoryId && x.id !== p.id && x.isActive !== false)
      .sort((a, b) => Math.abs(Math.log(a.price / p.price)) - Math.abs(Math.log(b.price / p.price)))
      .slice(0, 12);
  },
  /** "Birlikte alınanlar": farklı kategorilerden tamamlayıcı, ucuz ürünler */
  together(productId: number) {
    const p = findProduct(productId);
    if (!p) return [];
    const pairs: Record<number, number[]> = { 1: [9, 8], 2: [10, 14], 3: [8, 3], 4: [13, 3], 5: [16, 11], 6: [6, 15], 7: [1, 8], 8: [1, 3], 9: [1, 17], 10: [2, 12], 11: [15, 5], 12: [10, 2], 13: [4, 15], 14: [2, 15], 15: [11, 6], 16: [5, 17], 17: [16, 9] };
    const cats = pairs[p.categoryId] ?? [];
    return cats.flatMap((c, i) => PRODUCTS.filter((x) => x.categoryId === c && x.unitInStock > 0 && x.price < Math.max(p.price, 1500)).slice(i, i + 1));
  },
  suggest(q: string): SearchSuggestion {
    const t = normalize(q.trim());
    if (!t) return { products: [], categories: [], brands: [] };
    // Önerilen sıralama: isminde geçenler önce, yalnızca açıklamada geçenler (ör. "kulaklık çıkışı") sona.
    const products = filterProducts(PRODUCTS, { pageNumber: 1, pageSize: 6, sortBy: "id", sortOrder: "asc", searchTerm: q })
      .slice(0, 6)
      .map((p) => ({ id: p.id, productName: p.productName, imageUrl: p.imageUrl, price: p.price, categoryName: p.categoryName }));
    const categories = CATEGORIES.filter((c) => normalize(c.categoryName).includes(t)).slice(0, 3).map(({ id, categoryName }) => ({ id, categoryName }));
    const brands = [...new Set(PRODUCTS.map((p) => p.brand ?? ""))].filter((b) => normalize(b).includes(t)).slice(0, 4);
    return { products, categories, brands };
  },

  reviews(productId: number) {
    return [...extraReviews.filter((r) => r.productId === productId), ...reviewsForProduct(productId)];
  },
  reviewSummary(productId: number) {
    const list = db.reviews(productId);
    const distribution = [5, 4, 3, 2, 1].map((n) => list.filter((r) => r.rating === n).length);
    return { productId, averageRating: averageRating(list), totalReviews: list.length, distribution };
  },
  addReview(body: Omit<Review, "id" | "createdAt">) {
    const r: Review = { ...body, id: nextReviewId++, createdAt: nowIso(), helpful: 0, verified: true };
    extraReviews.unshift(r);
    const p = findProduct(body.productId)!;
    const s = db.reviewSummary(p.id);
    p.rating = s.averageRating;
    p.reviewCount = s.totalReviews;
    return r;
  },

  userByToken(token: string | null) {
    const id = token ? tokens.get(token) : undefined;
    return id ? (users.find((u) => u.id === id) ?? null) : null;
  },
  login(email: string, password: string) {
    const user = users.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (!user || user.password !== password) return null;
    return { user, token: issueToken(user.id) };
  },
  register(body: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    address?: string;
    city?: string;
    postalCode?: string;
    phoneNumber?: string;
  }) {
    if (users.some((u) => u.email.toLowerCase() === body.email.toLowerCase())) {
      return { error: "EMAIL_TAKEN" as const };
    }
    const id = nextUserId++;
    const user: DemoUser = {
      id,
      email: body.email,
      password: body.password,
      firstName: body.firstName,
      lastName: body.lastName,
      isEmailVerified: true,
      role: "customer",
    };
    users.push(user);
    settings.set(id, { language: "tr", currency: "TRY", emailNotifications: true });
    notify(id, { title: "Hoş geldiniz", message: `Merhaba ${user.firstName}, hesabınız oluşturuldu. HOSGELDIN10 kodu ile ilk alışverişinde %10 indirim!`, type: "system", isRead: false });
    if (body.address && body.city) {
      db.addAddress(id, {
        title: "Ev",
        fullAddress: body.address,
        city: body.city,
        district: body.city,
        postalCode: body.postalCode || "00000",
        country: "Turkey",
        isDefault: true,
        phoneNumber: body.phoneNumber,
      });
    }
    return { user, token: issueToken(id) };
  },
  logout(token: string) {
    tokens.delete(token);
  },
  changePassword(user: DemoUser, current: string, next: string, confirm: string) {
    if (user.password !== current) return "Mevcut şifre hatalı.";
    if (next.length < 6) return "Yeni şifre en az 6 karakter olmalı.";
    if (next !== confirm) return "Yeni şifreler eşleşmiyor.";
    user.password = next;
    return null;
  },

  cart: cartDto,
  /** quantity: route katmanında pozitif tamsayı olarak doğrulanmış olmalı. */
  cartAdd(userId: number, productId: number, quantity: number, variant: { color?: string; size?: string } = {}) {
    const p = findProduct(productId);
    if (!p || p.isActive === false) return { error: "PRODUCT_NOT_AVAILABLE" as const };
    const color = p.colors?.length ? (p.colors.find((c) => c.name === variant.color)?.name ?? p.colors[0].name) : undefined;
    const size = p.sizes?.length ? p.sizes.find((s) => s === variant.size) : undefined;
    if (p.sizes?.length && !size) return { error: "SIZE_REQUIRED" as const };
    const items = carts.get(userId) ?? [];
    const row = items.find((i) => lineIdOf(i) === lineIdOf({ productId, color, size }));
    // Stok ürün bazında tutulur: aynı ürünün tüm varyantlarının toplamı stoğu aşamaz.
    const inCart = items.filter((i) => i.productId === productId).reduce((a, i) => a + i.quantity, 0);
    if (inCart + quantity > p.unitInStock) return { error: "STOCK_INSUFFICIENT" as const };
    if (row) row.quantity += quantity;
    else items.push({ productId, quantity, color, size });
    carts.set(userId, items);
    return { cart: cartDto(userId) };
  },
  /** quantity: 0 satırı siler. */
  cartUpdate(userId: number, lineId: string, quantity: number) {
    const items = carts.get(userId) ?? [];
    const row = items.find((i) => lineIdOf(i) === lineId);
    if (!row) return { error: "NOT_IN_CART" as const };
    if (quantity === 0) return { cart: db.cartRemove(userId, lineId) };
    const others = items.filter((i) => i !== row && i.productId === row.productId).reduce((a, i) => a + i.quantity, 0);
    if (others + quantity > (findProduct(row.productId)?.unitInStock ?? 0)) return { error: "STOCK_INSUFFICIENT" as const };
    row.quantity = quantity;
    return { cart: cartDto(userId) };
  },
  cartRemove(userId: number, lineId: string) {
    carts.set(userId, (carts.get(userId) ?? []).filter((i) => lineIdOf(i) !== lineId));
    return cartDto(userId);
  },
  cartClear(userId: number) {
    carts.set(userId, []);
    cartCoupons.delete(userId);
  },
  applyCoupon(userId: number, code: string) {
    const subtotal = cartDto(userId).totalAmount;
    const ev = evalCoupon(code, subtotal);
    if (ev.error) return { error: ev.error };
    cartCoupons.set(userId, code.toUpperCase());
    return { cart: cartDto(userId) };
  },
  removeCoupon(userId: number) {
    cartCoupons.delete(userId);
    return cartDto(userId);
  },
  coupons: () => COUPONS,
  shippingMethods: () => SHIPPING_METHODS,

  addresses: (userId: number) => addresses.get(userId) ?? [],
  addAddress(userId: number, body: Omit<Address, "id" | "userId">) {
    const list = addresses.get(userId) ?? [];
    const isDefault = body.isDefault || list.length === 0;
    if (isDefault) list.forEach((a) => (a.isDefault = false));
    const a: Address = { ...body, isDefault, id: nextAddrId++, userId };
    list.push(a);
    addresses.set(userId, list);
    return a;
  },
  deleteAddress(userId: number, id: number) {
    addresses.set(userId, db.addresses(userId).filter((a) => a.id !== id));
  },

  payments: (userId: number) => payments.get(userId) ?? [],
  addPayment(userId: number, body: { cardHolderName?: string; cardNumber?: string; expiryMonth?: number; expiryYear?: number; isDefault?: boolean }) {
    const list = payments.get(userId) ?? [];
    const isDefault = body.isDefault || list.length === 0;
    if (isDefault) list.forEach((p) => (p.isDefault = false));
    // Kart numarasının yalnızca son 4 hanesi saklanır.
    const last4 = (body.cardNumber || "0000").replace(/\D/g, "").slice(-4);
    const p: PaymentMethod = {
      id: nextPayId++,
      type: "CREDIT_CARD",
      cardHolderName: body.cardHolderName,
      cardNumber: `**** **** **** ${last4}`,
      expiryMonth: body.expiryMonth,
      expiryYear: body.expiryYear,
      isDefault,
    };
    list.push(p);
    payments.set(userId, list);
    return p;
  },
  deletePayment(userId: number, id: number) {
    payments.set(userId, db.payments(userId).filter((p) => p.id !== id));
  },

  favorites(userId: number): Favorite[] {
    return (favorites.get(userId) ?? []).flatMap((productId) => {
      const p = findProduct(productId);
      if (!p) return [];
      return [{
        id: productId,
        productId,
        productName: p.productName,
        productImageUrl: p.imageUrl,
        productPrice: p.price,
        productCategory: p.categoryName,
      }];
    });
  },
  favoriteIds: (userId: number) => favorites.get(userId) ?? [],
  favAdd(userId: number, productId: number) {
    const ids = favorites.get(userId) ?? [];
    if (!ids.includes(productId)) ids.push(productId);
    favorites.set(userId, ids);
    return db.favorites(userId).find((f) => f.productId === productId);
  },
  favRemove(userId: number, productId: number) {
    favorites.set(userId, (favorites.get(userId) ?? []).filter((id) => id !== productId));
  },
  favCheck: (userId: number, productId: number) => (favorites.get(userId) ?? []).includes(productId),

  settings: (userId: number): UserSettings =>
    settings.get(userId) ?? { language: "tr", currency: "TRY", emailNotifications: true },
  putSettings(userId: number, body: UserSettings) {
    const next = { ...db.settings(userId), ...body };
    settings.set(userId, next);
    return next;
  },

  notifications: (userId: number) => notifications.get(userId) ?? [],
  markRead(userId: number, id: number) {
    const n = db.notifications(userId).find((x) => x.id === id);
    if (n) n.isRead = true;
    return n;
  },
  markAllRead(userId: number) {
    for (const n of db.notifications(userId)) n.isRead = true;
  },

  // ---- 3D Secure simülasyonu: kod her zaman 123456, SMS gönderilmez.
  start3ds(userId: number, amount: number) {
    const txId = crypto.randomUUID();
    threeDS.set(txId, { userId, code: "123456", amount });
    return { txId, phoneMasked: "+90 5** *** ** 00", amount, hint: "Demo doğrulama kodu: 123456" };
  },
  verify3ds(userId: number, txId: string, code: string) {
    const tx = threeDS.get(txId);
    if (!tx || tx.userId !== userId) return { error: "PAYMENT_TX_NOT_FOUND" as const };
    if (tx.code !== code.trim()) return { error: "PAYMENT_CODE_INVALID" as const };
    tx.token = `pay_${crypto.randomUUID()}`;
    return { paymentToken: tx.token };
  },

  orders(userId: number) {
    return orders.filter((o) => o.userId === userId).map((o) => o.order).reverse();
  },
  order(userId: number, id: number) {
    return orders.find((o) => o.userId === userId && o.order.id === id)?.order;
  },
  /** Sipariş, istemcinin gönderdiği listeden değil sunucudaki sepetten oluşturulur. */
  createOrder(
    userId: number,
    body: { shippingAddressId: number; paymentMethodId: number; notes?: string; shippingMethod?: ShippingMethodId; paymentToken?: string },
    idemKey: string | null,
  ) {
    const replay = idemKey ? idempotency.get(`${userId}:${idemKey}`) : undefined;
    if (replay) return { order: replay };
    const addr = db.addresses(userId).find((a) => a.id === body.shippingAddressId);
    if (!addr) return { error: "ADDRESS_NOT_OWNED" as const };
    const pay = db.payments(userId).find((p) => p.id === body.paymentMethodId);
    if (!pay) return { error: "PAYMENT_NOT_OWNED" as const };
    const tx = [...threeDS.values()].find((t) => t.token && t.token === body.paymentToken && t.userId === userId && !t.used);
    if (!tx) return { error: "PAYMENT_NOT_VERIFIED" as const };
    const rows = carts.get(userId) ?? [];
    if (!rows.length) return { error: "CART_EMPTY" as const };

    // Önce tüm satırları doğrula, sonra stok düş: yarım kalan sipariş stok yemesin.
    const need = new Map<number, number>();
    for (const r of rows) need.set(r.productId, (need.get(r.productId) ?? 0) + r.quantity);
    for (const [productId, quantity] of need) {
      const p = findProduct(productId);
      if (!p || p.isActive === false) return { error: "PRODUCT_NOT_AVAILABLE" as const };
      if (quantity > p.unitInStock) return { error: "STOCK_INSUFFICIENT" as const };
    }
    const cart = cartDto(userId);
    const method = SHIPPING_METHODS.find((m) => m.id === body.shippingMethod) ?? SHIPPING_METHODS[0];
    const fee = shippingFee(method.id, cart.totalAmount, !!cart.coupon?.freeShipping);
    const discountAmount = cart.coupon?.discount ?? 0;
    const total = round2(Math.max(0, cart.totalAmount - discountAmount) + fee);
    // Ödeme onayı sepetin o anki tutarı için alındı; arada sepet değiştiyse yeniden onay gerekir.
    if (Math.abs(total - tx.amount) > 0.01) return { error: "PAYMENT_AMOUNT_CHANGED" as const };

    const items = rows.map((r) => {
      findProduct(r.productId)!.unitInStock -= r.quantity;
      const p = findProduct(r.productId)!;
      p.soldCount = (p.soldCount ?? 0) + r.quantity;
      return orderItem(r);
    });
    tx.used = true;

    const u = users.find((x) => x.id === userId)!;
    const id = nextOrderId++;
    const order: Order = {
      id,
      orderNumber: `KM-${1000 + id}`,
      subtotal: cart.totalAmount,
      shippingFee: fee,
      discountAmount,
      couponCode: cart.coupon?.code,
      shippingMethod: method.id,
      totalAmount: total,
      status: "pending",
      items,
      shippingAddress: addr,
      paymentMethod: pay,
      notes: body.notes,
      createdAt: nowIso(),
      customerName: `${u.firstName} ${u.lastName}`,
      demoNextAction: "DEMO_ADVANCE_FULFILLMENT",
      estimatedDeliveryAt: new Date(Date.now() + (method.id === "express" ? 1 : 3) * 86400000).toISOString(),
    };
    addEvent(order, "pending", order.createdAt, `Ödeme onaylandı, siparişiniz alındı (${pay.cardNumber?.slice(-4)} ile biten kart)`);
    orders.push({ userId, order });
    carts.set(userId, []);
    cartCoupons.delete(userId);
    if (idemKey) idempotency.set(`${userId}:${idemKey}`, order);
    notify(userId, { title: "Sipariş alındı", message: `${order.orderNumber} numaralı siparişiniz alındı.`, type: "order", isRead: false });
    return { order };
  },
  cancelOrder(userId: number, id: number, reason?: string) {
    const o = db.order(userId, id);
    if (!o) return { error: "ORDER_NOT_FOUND" as const };
    if (!["pending", "processing"].includes(o.status)) return { error: "ORDER_NOT_CANCELLABLE" as const };
    // İptal edilen ürünler stoğa geri döner.
    for (const it of o.items) {
      const p = findProduct(it.productId);
      if (p) p.unitInStock += it.quantity;
    }
    Object.assign(o, { status: "cancelled", cancelReason: reason, demoNextAction: null, updatedAt: nowIso() });
    addEvent(o, "cancelled", nowIso(), reason ? `İptal edildi: ${reason}` : undefined);
    return { order: o };
  },
  returnRequest(userId: number, id: number, reason: string) {
    const o = db.order(userId, id);
    if (!o) return { error: "ORDER_NOT_FOUND" as const };
    if (o.status !== "delivered") return { error: "RETURN_NOT_ALLOWED" as const };
    Object.assign(o, { status: "returnRequested", returnReason: reason, returnRequestedAt: nowIso(), demoNextAction: null });
    addEvent(o, "returnRequested");
    return { order: o };
  },
  demoAdvance(userId: number, id: number) {
    const o = db.order(userId, id);
    if (!o) return { error: "ORDER_NOT_FOUND" as const };
    return advance(o);
  },

  // ---------------------------------------------------------------- yönetim paneli
  admin: {
    stats(): AdminStats {
      const all = orders.map((o) => o.order);
      const valid = all.filter((o) => o.status !== "cancelled");
      const revenue = round2(valid.reduce((a, o) => a + o.totalAmount, 0));
      const byStatus = Object.entries(
        all.reduce<Record<string, number>>((acc, o) => ((acc[o.status] = (acc[o.status] ?? 0) + 1), acc), {}),
      ).map(([status, count]) => ({ status, count }));
      const daily = Array.from({ length: 30 }, (_, i) => {
        const d = new Date(Date.now() - (29 - i) * 86400000);
        const key = d.toISOString().slice(0, 10);
        const day = valid.filter((o) => o.createdAt?.slice(0, 10) === key);
        return { date: key, revenue: round2(day.reduce((a, o) => a + o.totalAmount, 0)), orders: day.length };
      });
      const top = new Map<number, { quantity: number; revenue: number }>();
      for (const o of valid) for (const it of o.items) {
        const t = top.get(it.productId) ?? { quantity: 0, revenue: 0 };
        t.quantity += it.quantity;
        t.revenue = round2(t.revenue + it.totalPrice);
        top.set(it.productId, t);
      }
      return {
        revenue,
        orderCount: all.length,
        customerCount: new Set(orders.map((o) => o.userId)).size,
        avgBasket: valid.length ? round2(revenue / valid.length) : 0,
        byStatus,
        daily,
        topProducts: [...top].sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 6).map(([pid, t]) => {
          const p = findProduct(pid)!;
          return { productId: pid, productName: p.productName, imageUrl: p.imageUrl, ...t };
        }),
        lowStock: PRODUCTS.filter((p) => p.unitInStock < 10).sort((a, b) => a.unitInStock - b.unitInStock).slice(0, 8)
          .map((p) => ({ id: p.id, productName: p.productName, unitInStock: p.unitInStock, imageUrl: p.imageUrl })),
      };
    },
    orders(status?: string) {
      return orders.map((o) => o.order).filter((o) => !status || o.status === status).sort((a, b) => b.id - a.id);
    },
    advance(id: number) {
      const o = orders.find((x) => x.order.id === id)?.order;
      if (!o) return { error: "ORDER_NOT_FOUND" as const };
      return advance(o);
    },
    updateProduct(id: number, patch: { unitPrice?: number; discount?: number; unitInStock?: number; isActive?: boolean }) {
      const p = findProduct(id);
      if (!p) return { error: "PRODUCT_NOT_FOUND" as const };
      if (patch.unitPrice != null) p.unitPrice = patch.unitPrice;
      if (patch.discount != null) p.discount = patch.discount;
      if (patch.unitInStock != null) p.unitInStock = patch.unitInStock;
      if (patch.isActive != null) p.isActive = patch.isActive;
      p.price = round2(Math.round(p.unitPrice * (100 - (p.discount ?? 0))) / 100);
      p.freeShipping = p.price >= FREE_SHIPPING_LIMIT;
      return { product: p };
    },
  },
};

function advance(o: Order) {
  if (o.status === "pending") {
    o.status = "processing";
  } else if (o.status === "processing") {
    o.status = "shipped";
    o.shippedAt = nowIso();
    o.carrier ||= o.shippingMethod === "pickup" ? "KapıdaMart Noktası" : "Yurtiçi Kargo";
    o.trackingNumber ||= `TR${o.id}${Date.now().toString().slice(-8)}TR`;
    o.estimatedDeliveryAt = new Date(Date.now() + (o.shippingMethod === "express" ? 1 : 2) * 86400000).toISOString();
  } else if (o.status === "shipped") {
    o.status = "delivered";
  } else {
    return { error: "DEMO_ADVANCE_INVALID_STATE" as const };
  }
  addEvent(o, o.status);
  o.demoNextAction = o.status === "delivered" ? null : "DEMO_ADVANCE_FULFILLMENT";
  o.updatedAt = nowIso();
  return { order: o };
}

/** Oturum başına ayrı token: aynı hesaba birden çok cihaz/ziyaretçi girebilir. */
function issueToken(userId: number) {
  const token = `demo.${userId}.${crypto.randomUUID()}`;
  tokens.set(token, userId);
  return token;
}

// GitHub Pages'te sunucu yok: tarayıcı mock'u (src/lib/mockApi.ts) tüm durumu bu JSON ile
// localStorage'a yazar ve açılışta geri yükler.
const maps = { tokens, carts, cartCoupons, addresses, payments, favorites, settings, notifications, idempotency, threeDS };
const SCHEMA = 2;

export function dump(): string {
  return JSON.stringify({
    v: SCHEMA,
    users,
    orders,
    extraReviews,
    maps: Object.fromEntries(Object.entries(maps).map(([k, m]) => [k, [...m]])),
    ids: [nextUserId, nextAddrId, nextPayId, nextOrderId, nextNotifId, nextReviewId],
    products: PRODUCTS.map((p) => [p.unitInStock, p.rating, p.reviewCount, p.unitPrice, p.discount, p.price, p.isActive, p.soldCount]),
  });
}

export function load(json: string) {
  const s = JSON.parse(json);
  // Eski şemayla kaydedilmiş tarayıcı verisi yeni modele uymaz: seed verisiyle devam edilir.
  if (s.v !== SCHEMA) return;
  users.splice(0, users.length, ...s.users);
  orders.splice(0, orders.length, ...s.orders);
  extraReviews.splice(0, extraReviews.length, ...s.extraReviews);
  for (const [k, m] of Object.entries(maps) as [keyof typeof maps, Map<unknown, unknown>][]) {
    m.clear();
    for (const [key, v] of s.maps[k] ?? []) m.set(key, v);
  }
  [nextUserId, nextAddrId, nextPayId, nextOrderId, nextNotifId, nextReviewId] = s.ids;
  PRODUCTS.forEach((p, i) => {
    const r = s.products[i];
    if (r) [p.unitInStock, p.rating, p.reviewCount, p.unitPrice, p.discount, p.price, p.isActive, p.soldCount] = r;
  });
}
