"use client";

import { useEffect, useState } from "react";

/** Gün sonuna kalan süre: flaş fırsatlar her gece yenilenir. */
export function Countdown() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const end = new Date();
      end.setHours(24, 0, 0, 0);
      setLeft(Math.max(0, end.getTime() - Date.now()));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  // Sunucu render'ı ile istemci uyuşsun diye ilk karede tire gösterilir.
  const parts = left == null ? ["--", "--", "--"] : [3600000, 60000, 1000].map((u, i) => {
    const v = i === 0 ? Math.floor(left / u) : Math.floor((left % (i === 1 ? 3600000 : 60000)) / u);
    return String(v).padStart(2, "0");
  });
  return (
    <span className="countdown" aria-label="Kampanyanın bitmesine kalan süre">
      {parts.map((p, i) => (
        <span key={i} className="countdown__cell">
          {p}
        </span>
      ))}
    </span>
  );
}
