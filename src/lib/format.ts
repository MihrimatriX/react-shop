const tryFormat = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const tryShort = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
/** Kuruşsuz gösterim (grafik ve kartlarda) */
export const formatTryShort = (n: number) => tryShort.format(n);
const dateFormat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });

export const formatTry = (n: number) => tryFormat.format(n);

export const formatDate = (iso?: string | null) => (iso ? dateFormat.format(new Date(iso)) : "—");

export function stars(rating: number) {
  const n = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

export type StatusTone = "ok" | "warn" | "danger" | "muted";

/**
 * Sunucudaki sipariş durumunu (pending, processing, shipped, delivered,
 * cancelled, returnRequested) kullanıcıya gösterilecek etiket ve renk tonuna çevirir.
 * Ton, CSS'teki `.status--<tone>` sınıfına karşılık gelir.
 */
const STATUS: Record<string, { label: string; tone: StatusTone }> = {
  pending: { label: "Sipariş alındı", tone: "warn" },
  processing: { label: "Hazırlanıyor", tone: "warn" },
  shipped: { label: "Kargoda", tone: "ok" },
  delivered: { label: "Teslim edildi", tone: "ok" },
  cancelled: { label: "İptal edildi", tone: "danger" },
  returnRequested: { label: "İade talebi", tone: "muted" },
};

export function orderStatus(status: string): { label: string; tone: StatusTone } {
  return STATUS[status] ?? { label: status, tone: "muted" };
}

const dayFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long" });
export const formatDay = (iso?: string | null) => (iso ? dayFormat.format(new Date(iso)) : "—");

const compact = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });
/** 12.400 → "12,4 B" */
export const formatCompact = (n: number) => compact.format(n);
