export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  /** Sunucu iş kuralı / hata kodu (örn. STOCK_INSUFFICIENT) */
  code?: string;
  httpStatus: number;
}

export interface AuthUser {
  token: string;
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  isEmailVerified?: boolean;
  role?: "customer" | "admin";
}

export interface Product {
  id: number;
  productName: string;
  /** Liste fiyatı */
  unitPrice: number;
  /** İndirim sonrası satış fiyatı */
  price: number;
  rating: number;
  reviewCount: number;
  unitInStock: number;
  quantityPerUnit: string;
  categoryId: number;
  categoryName?: string;
  description?: string;
  imageUrl?: string;
  discount?: number;
  isActive?: boolean;
  brand?: string;
  /** Galeri: ilk görsel imageUrl ile aynıdır */
  images?: string[];
  colors?: ColorOption[];
  sizes?: string[];
  specs?: { label: string; value: string }[];
  seller?: Seller;
  soldCount?: number;
  favoriteCount?: number;
  isNew?: boolean;
  /** Bugün kargoda */
  fastDelivery?: boolean;
  freeShipping?: boolean;
}

export interface ColorOption {
  name: string;
  hex: string;
}

export interface Seller {
  id: number;
  name: string;
  /** 10 üzerinden mağaza puanı */
  rating: number;
  followers: number;
  official?: boolean;
}

export interface Facets {
  brands: { name: string; count: number }[];
  minPrice: number;
  maxPrice: number;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

export interface Category {
  id: number;
  categoryName: string;
  description?: string;
  icon?: string;
  color?: string;
  imageUrl?: string;
  isActive?: boolean;
}

export interface Campaign {
  id: number;
  title: string;
  subtitle?: string;
  description?: string;
  discount?: number;
  imageUrl?: string;
  backgroundColor?: string;
  timeLeft?: string;
  buttonText?: string;
  buttonHref?: string;
  isActive?: boolean;
}

export interface Review {
  id: number;
  rating: number;
  title?: string;
  comment?: string;
  userName?: string;
  productId: number;
  createdAt?: string;
  helpful?: number;
  verified?: boolean;
  /** Satın alınan varyant, ör. "Siyah · Beden: M" */
  variant?: string;
}

export interface ReviewSummary {
  productId: number;
  averageRating: number;
  totalReviews: number;
  /** 5..1 yıldız sayıları */
  distribution?: number[];
}

export interface Address {
  id: number;
  userId?: number;
  title: string;
  fullAddress: string;
  city: string;
  district: string;
  postalCode: string;
  country?: string;
  isDefault?: boolean;
  phoneNumber?: string;
}

export interface PaymentMethod {
  id: number;
  type: string;
  cardHolderName?: string;
  cardNumber?: string;
  expiryMonth?: number;
  expiryYear?: number;
  isDefault?: boolean;
}

export interface Order {
  id: number;
  orderNumber: string;
  totalAmount: number;
  status: string;
  items: OrderItem[];
  shippingAddress?: Address;
  paymentMethod?: PaymentMethod;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  trackingNumber?: string;
  carrier?: string;
  shippedAt?: string;
  estimatedDeliveryAt?: string;
  cancelReason?: string;
  returnReason?: string;
  returnRequestedAt?: string;
  /** DEMO_ADVANCE_FULFILLMENT: demo ortamında lojistik adımı simüle et */
  demoNextAction?: string | null;
  subtotal?: number;
  shippingFee?: number;
  discountAmount?: number;
  couponCode?: string;
  shippingMethod?: ShippingMethodId;
  timeline?: OrderEvent[];
  customerName?: string;
}

export interface OrderEvent {
  status: string;
  at: string;
  note?: string;
}

export type ShippingMethodId = "standard" | "express" | "pickup";

export interface ShippingMethod {
  id: ShippingMethodId;
  label: string;
  description: string;
  fee: number;
  /** Bu tutarın üzerinde ücretsiz (yoksa her zaman ücretli) */
  freeOver?: number;
  eta: string;
}

export interface Coupon {
  code: string;
  description: string;
  type: "percent" | "amount" | "shipping";
  value: number;
  minTotal: number;
}

export interface OrderItem {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  productImageUrl?: string;
  color?: string;
  size?: string;
}

export interface Favorite {
  id: number;
  productId: number;
  productName: string;
  productImageUrl?: string;
  productPrice: number;
  productCategory?: string;
}

export interface UserSettings {
  language?: string;
  currency?: string;
  emailNotifications?: boolean;
  smsNotifications?: boolean;
  marketingEmails?: boolean;
  theme?: string;
  itemsPerPage?: number;
}

export interface CartItemDto {
  /** Ürün + renk + beden; aynı ürünün farklı bedenleri ayrı satırdır */
  lineId: string;
  productId: number;
  color?: string;
  size?: string;
  /** İndirimsiz liste fiyatı */
  listPrice: number;
  productName: string;
  productImageUrl?: string;
  /** İndirim sonrası birim fiyat */
  unitPrice: number;
  quantity: number;
  totalPrice: number;
  unitInStock: number;
}

export interface CartDto {
  userId: number;
  items: CartItemDto[];
  totalItems: number;
  /** Ürünlerin indirimli toplamı (kupon ve kargo hariç) */
  totalAmount: number;
  /** Liste fiyatına göre kazanç */
  savings: number;
  coupon?: { code: string; description: string; discount: number; freeShipping?: boolean };
  couponError?: string;
  /** Standart kargo ile tahmini kargo ücreti */
  shippingFee: number;
  freeShippingRemaining: number;
  grandTotal: number;
}

export interface SearchSuggestion {
  products: { id: number; productName: string; imageUrl?: string; price: number; categoryName?: string }[];
  categories: { id: number; categoryName: string }[];
  brands: string[];
}

export interface AdminStats {
  revenue: number;
  orderCount: number;
  customerCount: number;
  avgBasket: number;
  byStatus: { status: string; count: number }[];
  daily: { date: string; revenue: number; orders: number }[];
  topProducts: { productId: number; productName: string; imageUrl?: string; quantity: number; revenue: number }[];
  lowStock: { id: number; productName: string; unitInStock: number; imageUrl?: string }[];
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type?: string;
  isRead?: boolean;
  createdAt?: string;
}
