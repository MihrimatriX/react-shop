import type {
  AdminStats,
  Coupon,
  Facets,
  SearchSuggestion,
  ShippingMethod,
  ShippingMethodId,
  Address,
  ApiResponse,
  AuthUser,
  CartDto,
  Favorite,
  NotificationItem,
  Order,
  PaymentMethod,
  Product,
  Review,
  ReviewSummary,
  SpringPage,
  UserSettings,
} from "../types/api";
import { useAuthStore } from "../store/authStore";

const prefix = process.env.NEXT_PUBLIC_API_URL || "";
// GitHub Pages build'inde backend yok: istekler tarayıcıdaki sahte API'ye gider.
const mock = process.env.NEXT_PUBLIC_MOCK_API === "true";

type Init = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
};

async function req<T>(path: string, { method, body, token, headers }: Init = {}): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    const init: RequestInit = {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    };
    res = mock
      ? await (await import("./mockApi")).mockFetch(path, init)
      : await fetch(`${prefix}${path}`, init);
  } catch {
    return { success: false, message: "Ağ hatası: sunucuya ulaşılamadı.", httpStatus: 0 };
  }
  // Oturumlar sunucu belleğinde; sunucu yeniden başlarsa saklı token geçersiz kalır.
  // Hâlâ aynı token ile oturum açıksa kapat ki arayüz "girişli ama her şey 401" durumunda kalmasın.
  if (res.status === 401 && token && useAuthStore.getState().user?.token === token) {
    useAuthStore.getState().logout();
  }
  const data = await res
    .json()
    .catch(() => ({ success: false, message: `Beklenmeyen yanıt (${res.status}).` }));
  return { ...data, httpStatus: res.status };
}

/** Başarısız yanıtı Error'a çevirir; react-query queryFn / mutationFn içinde kullanılır. */
export function unwrap<T>(r: ApiResponse<T>): T {
  if (!r.success) throw new Error(r.message || `İstek tamamlanamadı (${r.httpStatus}).`);
  return r.data as T;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      req<AuthUser>("/api/auth/login", { method: "POST", body: { email, password } }),
    register: (body: Record<string, string>) =>
      req<AuthUser>("/api/auth/register", { method: "POST", body }),
    logout: (token: string) => req<null>("/api/auth/logout", { method: "POST", token }),
  },

  products: {
    page: (params: URLSearchParams) => req<SpringPage<Product> & { facets: Facets }>(`/api/product?${params}`),
    one: (id: number) => req<Product>(`/api/product/${id}`),
    related: (id: number) => req<Product[]>(`/api/product/${id}/related`),
    together: (id: number) => req<Product[]>(`/api/product/${id}/together`),
    bestsellers: () => req<Product[]>("/api/product/bestsellers"),
    suggest: (q: string) => req<SearchSuggestion>(`/api/product/suggest?q=${encodeURIComponent(q)}`),
    byIds: (ids: number[]) =>
      req<SpringPage<Product>>(`/api/product?pageSize=100&ids=${ids.join(",")}`),
  },

  reviews: {
    byProduct: (productId: number) => req<Review[]>(`/api/review/product/${productId}`),
    summary: (productId: number) => req<ReviewSummary>(`/api/review/product/${productId}/summary`),
    create: (token: string, body: { productId: number; rating: number; title?: string; comment?: string }) =>
      req<Review>("/api/review", { method: "POST", body, token }),
  },

  cart: {
    get: (token: string) => req<CartDto>("/api/cart", { token }),
    add: (token: string, productId: number, quantity: number, variant: { color?: string; size?: string } = {}) =>
      req<CartDto>("/api/cart/add", { method: "POST", body: { productId, quantity, ...variant }, token }),
    update: (token: string, lineId: string, quantity: number) =>
      req<CartDto>("/api/cart/update", { method: "PUT", body: { lineId, quantity }, token }),
    remove: (token: string, lineId: string) =>
      req<CartDto>(`/api/cart/remove/${encodeURIComponent(lineId)}`, { method: "DELETE", token }),
    applyCoupon: (token: string, code: string) =>
      req<CartDto>("/api/cart/coupon", { method: "POST", body: { code }, token }),
    removeCoupon: (token: string) => req<CartDto>("/api/cart/coupon", { method: "DELETE", token }),
  },

  checkout: {
    shippingMethods: () => req<ShippingMethod[]>("/api/shipping-method"),
    coupons: () => req<Coupon[]>("/api/coupon"),
    start3ds: (token: string, amount: number) =>
      req<{ txId: string; phoneMasked: string; amount: number; hint: string }>("/api/payment/3ds/start", { method: "POST", body: { amount }, token }),
    verify3ds: (token: string, txId: string, code: string) =>
      req<{ paymentToken: string }>("/api/payment/3ds/verify", { method: "POST", body: { txId, code }, token }),
  },

  admin: {
    stats: (token: string) => req<AdminStats>("/api/admin/stats", { token }),
    products: (token: string, params: URLSearchParams) => req<SpringPage<Product>>(`/api/admin/products?${params}`, { token }),
    orders: (token: string, status?: string) => req<Order[]>(`/api/admin/orders${status ? `?status=${status}` : ""}`, { token }),
    advance: (token: string, id: number) => req<Order>(`/api/admin/order/${id}/advance`, { method: "POST", token }),
    updateProduct: (token: string, id: number, body: { unitPrice?: number; discount?: number; unitInStock?: number; isActive?: boolean }) =>
      req<Product>(`/api/admin/product/${id}`, { method: "PUT", body, token }),
  },

  orders: {
    list: (token: string) => req<Order[]>("/api/order", { token }),
    one: (token: string, id: number) => req<Order>(`/api/order/${id}`, { token }),
    /** Sipariş sunucudaki sepetten oluşur; aynı anahtarla tekrar gönderim aynı siparişi döner. */
    create: (
      token: string,
      body: { shippingAddressId: number; paymentMethodId: number; notes?: string; shippingMethod: ShippingMethodId; paymentToken: string },
      idempotencyKey: string,
    ) =>
      req<Order>("/api/order", {
        method: "POST",
        body,
        token,
        headers: { "Idempotency-Key": idempotencyKey },
      }),
    cancel: (token: string, id: number, reason?: string) =>
      req<Order>(`/api/order/${id}/cancel`, { method: "PUT", body: { reason }, token }),
    returnRequest: (token: string, id: number, reason: string) =>
      req<Order>(`/api/order/${id}/return-request`, { method: "POST", body: { reason }, token }),
    demoAdvanceFulfillment: (token: string, id: number) =>
      req<Order>(`/api/order/${id}/demo/advance-fulfillment`, { method: "POST", token }),
  },

  addresses: {
    list: (token: string, userId: number) => req<Address[]>(`/api/address/user/${userId}`, { token }),
    create: (token: string, body: Omit<Address, "id" | "userId">) =>
      req<Address>("/api/address", { method: "POST", body, token }),
    delete: (token: string, id: number) => req<null>(`/api/address/${id}`, { method: "DELETE", token }),
  },

  payments: {
    list: (token: string, userId: number) =>
      req<PaymentMethod[]>(`/api/payment-method/user/${userId}`, { token }),
    create: (token: string, body: object) =>
      req<PaymentMethod>("/api/payment-method", { method: "POST", body, token }),
    delete: (token: string, id: number) =>
      req<null>(`/api/payment-method/${id}`, { method: "DELETE", token }),
  },

  favorites: {
    list: (token: string) => req<Favorite[]>("/api/favorite", { token }),
    add: (token: string, productId: number) =>
      req<Favorite>("/api/favorite/add", { method: "POST", body: { productId }, token }),
    remove: (token: string, productId: number) =>
      req<null>(`/api/favorite/remove/${productId}`, { method: "DELETE", token }),
    check: (token: string, productId: number) => req<boolean>(`/api/favorite/check/${productId}`, { token }),
    ids: (token: string) => req<number[]>("/api/favorite/ids", { token }),
  },

  settings: {
    get: (token: string, userId: number) => req<UserSettings>(`/api/settings/user/${userId}`, { token }),
    put: (token: string, userId: number, body: UserSettings) =>
      req<UserSettings>(`/api/settings/user/${userId}`, { method: "PUT", body, token }),
  },

  notifications: {
    list: (token: string, userId: number) =>
      req<NotificationItem[]>(`/api/notification/user/${userId}`, { token }),
    markRead: (token: string, id: number) =>
      req<NotificationItem>(`/api/notification/${id}`, { method: "PUT", token }),
    markAllRead: (token: string) => req<null>("/api/notification/mark-all-read", { method: "PUT", token }),
  },

  security: {
    changePassword: (token: string, body: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
      req<null>("/api/security/change-password", { method: "POST", body, token }),
  },
};
