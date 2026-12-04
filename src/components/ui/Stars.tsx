/** Yarım yıldız destekli puan gösterimi (CSS genişliğiyle doldurulur). */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span className="stars" style={{ fontSize: size }} role="img" aria-label={`5 üzerinden ${value.toFixed(1)} puan`}>
      <span className="stars__bg">★★★★★</span>
      <span className="stars__fg" style={{ width: `${pct}%` }}>★★★★★</span>
    </span>
  );
}
