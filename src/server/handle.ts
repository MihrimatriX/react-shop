import { db, type DemoUser } from "./store";
import { fail, ok } from "./respond";


type Params = Record<string, string>;

/** Pozitif tamsayı değilse null. */
const posInt = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
/** Kırpılmış ve uzunluğu sınırlanmış metin; boşsa undefined. */
const text = (v: unknown, max = 500) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
/** Bozuk yüzde kodlamasında (ör. "%E0") hata fırlatmak yerine null. */
const decode = (v: string) => {
  try {
    return decodeURIComponent(v);
  } catch {
    return null;
  }
};
const invalid = (message: string) => fail("VALIDATION_ERROR", 400, message);

const SETTINGS_KEYS = ["language", "currency", "emailNotifications", "smsNotifications", "marketingEmails"];

function match(slug: string[], pattern: string): Params | null {
  const parts = pattern.split("/");
  if (parts.length !== slug.length) return null;
  const params: Params = {};
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith(":")) params[parts[i].slice(1)] = slug[i];
    else if (parts[i] !== slug[i]) return null;
  }
  return params;
}

function session(r: { user: DemoUser; token: string }) {
  const { user } = r;
  return ok({
    token: r.token,
    userId: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    isEmailVerified: user.isEmailVerified,
    role: user.role ?? "customer",
  });
}

/** Sahte API: Next route handler'ı ve GitHub Pages'teki tarayıcı mock'u aynı kodu çalıştırır. */
export async function handle(req: Request, slug: string[]) {
  const method = req.method;
  const q = new URL(req.url).searchParams;
  const raw: unknown = method === "POST" || method === "PUT" ? await req.json().catch(() => null) : null;
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const is = (verb: string, pattern: string) => (method === verb ? match(slug, pattern) : null);
  let m: Params | null;

  // ---- Herkese açık uçlar ----

  if (is("POST", "auth/login")) {
    const r = db.login(String(body.email ?? ""), String(body.password ?? ""));
    return r ? session(r) : fail("UNAUTHORIZED", 401, "E-posta veya şifre hatalı.");
  }

  if (is("POST", "auth/register")) {
    const email = text(body.email, 120) ?? "";
    const password = String(body.password ?? "");
    const firstName = text(body.firstName, 60);
    const lastName = text(body.lastName, 60);
    if (!/^\S+@\S+\.\S+$/.test(email)) return invalid("Geçerli bir e-posta girin.");
    if (password.length < 6) return invalid("Şifre en az 6 karakter olmalı.");
    if (!firstName || !lastName) return invalid("Ad ve soyad gerekli.");
    const r = db.register({
      email,
      password,
      firstName,
      lastName,
      address: text(body.address),
      city: text(body.city, 60),
      postalCode: text(body.postalCode, 10),
      phoneNumber: text(body.phoneNumber, 20),
    });
    return r.error ? fail(r.error) : session(r);
  }

  if (is("GET", "category")) return ok(db.categories());
  if (is("GET", "campaign/active")) return ok(db.campaigns());
  if (is("GET", "product/featured")) return ok(db.featured());
  if (is("GET", "product/discounted")) return ok(db.discounted());
  if (is("GET", "product/bestsellers")) return ok(db.bestsellers());
  if (is("GET", "product/new")) return ok(db.newArrivals());
  if (is("GET", "product/suggest")) return ok(db.suggest((q.get("q") ?? "").slice(0, 60)));
  if (is("GET", "shipping-method")) return ok(db.shippingMethods());
  if (is("GET", "coupon")) return ok(db.coupons());
  if ((m = is("GET", "product/:id/related"))) return ok(db.related(Number(m.id)));
  if ((m = is("GET", "product/:id/together"))) return ok(db.together(Number(m.id)));
  if ((m = is("GET", "product/category/:categoryId"))) return ok(db.byCategory(Number(m.categoryId)));

  if ((m = is("GET", "product/:id"))) {
    const p = db.product(Number(m.id));
    return p ? ok(p) : fail("PRODUCT_NOT_FOUND", 404);
  }

  if (is("GET", "product")) {
    const num = (k: string) => {
      const n = Number(q.get(k) || NaN);
      return Number.isFinite(n) ? n : undefined;
    };
    return ok(
      db.productsPage({
        pageNumber: posInt(q.get("pageNumber")) ?? 1,
        pageSize: Math.min(posInt(q.get("pageSize")) ?? 24, 100),
        sortBy: q.get("sortBy") || "id",
        sortOrder: q.get("sortOrder") || "asc",
        categoryId: posInt(q.get("categoryId")) ?? undefined,
        searchTerm: q.get("searchTerm") || undefined,
        minPrice: num("minPrice"),
        maxPrice: num("maxPrice"),
        brands: q.get("brands")?.split(",").filter(Boolean).slice(0, 20),
        minRating: num("minRating"),
        inStock: q.get("inStock") === "true",
        discounted: q.get("discounted") === "true",
        fastDelivery: q.get("fastDelivery") === "true",
        freeShipping: q.get("freeShipping") === "true",
        ids: q.get("ids")?.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100),
      }),
    );
  }

  if ((m = is("GET", "review/product/:productId/summary"))) return ok(db.reviewSummary(Number(m.productId)));
  if ((m = is("GET", "review/product/:productId"))) return ok(db.reviews(Number(m.productId)));

  // ---- Buradan sonrası oturum ister ----

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const u = db.userByToken(token);
  if (!u || !token) return fail("UNAUTHORIZED", 401);
  const forbidden = (userId: string) => Number(userId) !== u.id;

  if (is("POST", "auth/logout")) {
    db.logout(token);
    return ok(null);
  }

  if (is("POST", "review")) {
    const productId = Number(body.productId);
    const rating = Number(body.rating);
    if (!db.product(productId)) return fail("PRODUCT_NOT_FOUND", 404);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return invalid("Puan 1 ile 5 arasında olmalı.");
    return ok(
      db.addReview({
        productId,
        rating,
        title: text(body.title, 120),
        comment: text(body.comment, 1000),
        userName: `${u.firstName} ${u.lastName[0]}.`,
      }),
    );
  }

  if (is("GET", "cart")) return ok(db.cart(u.id));

  if (is("POST", "cart/add")) {
    const quantity = body.quantity === undefined ? 1 : posInt(body.quantity);
    if (!quantity) return invalid("Adet pozitif bir tamsayı olmalı.");
    const r = db.cartAdd(u.id, Number(body.productId), quantity, { color: text(body.color, 40), size: text(body.size, 20) });
    return r.error ? fail(r.error) : ok(r.cart);
  }

  if (is("PUT", "cart/update")) {
    const quantity = Number(body.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) return invalid("Adet 0 veya pozitif bir tamsayı olmalı.");
    const r = db.cartUpdate(u.id, lineId(body), quantity);
    return r.error ? fail(r.error) : ok(r.cart);
  }

  if ((m = is("DELETE", "cart/remove/:lineId"))) {
    const id = decode(m.lineId);
    return id === null ? invalid("Geçersiz sepet satırı.") : ok(db.cartRemove(u.id, lineId({ lineId: id })));
  }

  if (is("POST", "cart/coupon")) {
    const code = text(body.code, 30);
    if (!code) return invalid("Kupon kodu girin.");
    const r = db.applyCoupon(u.id, code);
    return r.error ? invalid(r.error) : ok(r.cart);
  }

  if (is("DELETE", "cart/coupon")) return ok(db.removeCoupon(u.id));

  if (is("DELETE", "cart/clear")) {
    db.cartClear(u.id);
    return ok(null);
  }

  if (is("GET", "order")) return ok(db.orders(u.id));

  if (is("POST", "payment/3ds/start")) {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return invalid("Geçersiz tutar.");
    return ok(db.start3ds(u.id, amount));
  }

  if (is("POST", "payment/3ds/verify")) {
    const r = db.verify3ds(u.id, String(body.txId ?? ""), String(body.code ?? ""));
    return r.error ? fail(r.error) : ok(r);
  }

  if (is("POST", "order")) {
    const r = db.createOrder(
      u.id,
      {
        shippingAddressId: Number(body.shippingAddressId),
        paymentMethodId: Number(body.paymentMethodId),
        notes: text(body.notes),
        shippingMethod: (["standard", "express", "pickup"] as const).find((x) => x === body.shippingMethod),
        paymentToken: text(body.paymentToken, 80),
      },
      text(req.headers.get("idempotency-key"), 64) ?? null,
    );
    return r.error ? fail(r.error) : ok(r.order);
  }

  if ((m = is("PUT", "order/:id/cancel"))) {
    const r = db.cancelOrder(u.id, Number(m.id), text(body.reason));
    return r.error ? fail(r.error) : ok(r.order);
  }

  if ((m = is("POST", "order/:id/return-request"))) {
    const reason = text(body.reason);
    if (!reason) return invalid("İade nedeni gerekli.");
    const r = db.returnRequest(u.id, Number(m.id), reason);
    return r.error ? fail(r.error) : ok(r.order);
  }

  if ((m = is("POST", "order/:id/demo/advance-fulfillment"))) {
    const r = db.demoAdvance(u.id, Number(m.id));
    return r.error ? fail(r.error) : ok(r.order);
  }

  if ((m = is("GET", "order/:id"))) {
    const o = db.order(u.id, Number(m.id));
    return o ? ok(o) : fail("ORDER_NOT_FOUND", 404);
  }

  if ((m = is("GET", "address/user/:userId"))) {
    return forbidden(m.userId) ? fail("FORBIDDEN", 403) : ok(db.addresses(u.id));
  }

  if (is("POST", "address")) {
    const fullAddress = text(body.fullAddress);
    const city = text(body.city, 60);
    if (!fullAddress || !city) return invalid("Açık adres ve şehir gerekli.");
    return ok(
      db.addAddress(u.id, {
        title: text(body.title, 40) ?? "Adres",
        fullAddress,
        city,
        district: text(body.district, 60) ?? "",
        postalCode: text(body.postalCode, 10) ?? "",
        country: text(body.country, 60) ?? "Turkey",
        isDefault: body.isDefault === true,
        phoneNumber: text(body.phoneNumber, 20),
      }),
    );
  }

  if ((m = is("DELETE", "address/:id"))) {
    db.deleteAddress(u.id, Number(m.id));
    return ok(null);
  }

  if ((m = is("GET", "payment-method/user/:userId"))) {
    return forbidden(m.userId) ? fail("FORBIDDEN", 403) : ok(db.payments(u.id));
  }

  if (is("POST", "payment-method")) {
    const digits = String(body.cardNumber ?? "").replace(/\D/g, "");
    const expiryMonth = posInt(body.expiryMonth);
    if (digits.length < 12 || digits.length > 19) return invalid("Geçerli bir kart numarası girin.");
    if (!expiryMonth || expiryMonth > 12) return invalid("Son kullanma ayı 1-12 olmalı.");
    return ok(
      db.addPayment(u.id, {
        cardHolderName: text(body.cardHolderName, 80),
        cardNumber: digits,
        expiryMonth,
        expiryYear: posInt(body.expiryYear) ?? undefined,
        isDefault: body.isDefault === true,
      }),
    );
  }

  if ((m = is("DELETE", "payment-method/:id"))) {
    db.deletePayment(u.id, Number(m.id));
    return ok(null);
  }

  if (is("GET", "favorite")) return ok(db.favorites(u.id));
  if (is("GET", "favorite/ids")) return ok(db.favoriteIds(u.id));

  if (is("POST", "favorite/add")) {
    const productId = Number(body.productId);
    if (!db.product(productId)) return fail("PRODUCT_NOT_FOUND", 404);
    return ok(db.favAdd(u.id, productId));
  }

  if ((m = is("DELETE", "favorite/remove/:productId"))) {
    db.favRemove(u.id, Number(m.productId));
    return ok(null);
  }

  if ((m = is("GET", "favorite/check/:productId"))) return ok(db.favCheck(u.id, Number(m.productId)));

  if ((m = is("GET", "settings/user/:userId"))) {
    return forbidden(m.userId) ? fail("FORBIDDEN", 403) : ok(db.settings(u.id));
  }

  if ((m = is("PUT", "settings/user/:userId"))) {
    if (forbidden(m.userId)) return fail("FORBIDDEN", 403);
    const patch = Object.fromEntries(
      Object.entries(body).filter(
        ([k, v]) => SETTINGS_KEYS.includes(k) && (typeof v === "boolean" || (typeof v === "string" && v.length <= 10)),
      ),
    );
    return ok(db.putSettings(u.id, patch));
  }

  if ((m = is("GET", "notification/user/:userId"))) {
    return forbidden(m.userId) ? fail("FORBIDDEN", 403) : ok(db.notifications(u.id));
  }

  if (is("PUT", "notification/mark-all-read")) {
    db.markAllRead(u.id);
    return ok(null);
  }

  if ((m = is("PUT", "notification/:id"))) {
    const n = db.markRead(u.id, Number(m.id));
    return n ? ok(n) : fail("NOTIFICATION_NOT_FOUND", 404);
  }

  if (is("POST", "security/change-password")) {
    const err = db.changePassword(
      u,
      String(body.currentPassword ?? ""),
      String(body.newPassword ?? ""),
      String(body.confirmPassword ?? ""),
    );
    return err ? invalid(err) : ok(null);
  }

  // ---- Yönetim paneli: yalnızca admin rolü
  if (slug[0] === "admin") {
    if (u.role !== "admin") return fail("FORBIDDEN", 403);
    if (is("GET", "admin/stats")) return ok(db.admin.stats());
    if (is("GET", "admin/products")) {
      return ok(
        db.productsPage({
          pageNumber: posInt(q.get("pageNumber")) ?? 1,
          pageSize: Math.min(posInt(q.get("pageSize")) ?? 20, 100),
          sortBy: "id",
          sortOrder: "asc",
          searchTerm: q.get("searchTerm") || undefined,
          includeInactive: true,
        }),
      );
    }
    if (is("GET", "admin/orders")) return ok(db.admin.orders(q.get("status") || undefined));
    if ((m = is("POST", "admin/order/:id/advance"))) {
      const r = db.admin.advance(Number(m.id));
      return r.error ? fail(r.error) : ok(r.order);
    }
    if ((m = is("PUT", "admin/product/:id"))) {
      const num = (v: unknown, max: number) => {
        if (v === undefined) return undefined;
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 && n <= max ? n : NaN;
      };
      const patch = {
        unitPrice: num(body.unitPrice, 1_000_000),
        discount: num(body.discount, 90),
        unitInStock: num(body.unitInStock, 100_000),
        isActive: typeof body.isActive === "boolean" ? body.isActive : undefined,
      };
      if (Object.values(patch).some((v) => Number.isNaN(v))) return invalid("Fiyat, indirim (%0-90) veya stok değeri geçersiz.");
      if (patch.unitInStock != null) patch.unitInStock = Math.floor(patch.unitInStock);
      const r = db.admin.updateProduct(Number(m.id), patch);
      return r.error ? fail(r.error) : ok(r.product);
    }
  }

  return fail("NOT_FOUND", 404);
}

/** Sepet satırı kimliği; eski istemciler yalnızca productId gönderebilir. */
function lineId(body: Record<string, unknown>) {
  if (typeof body.lineId === "string") return body.lineId.slice(0, 120);
  return `${Number(body.productId)}~~`;
}
