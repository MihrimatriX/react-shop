"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Campaign } from "../types/api";
import { Icon } from "./ui/Icon";

export function HeroSlider({ slides }: { slides: Campaign[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((x) => (x + 1) % slides.length), 5500);
    return () => clearTimeout(t);
  }, [i, paused, slides.length]);
  const go = (d: number) => setI((x) => (x + d + slides.length) % slides.length);

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      aria-label="Öne çıkan kampanyalar"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="hero__track" style={{ transform: `translateX(-${i * 100}%)` }}>
        {slides.map((s, k) => (
          <Link
            key={s.id}
            href={s.buttonHref ?? "/shop"}
            className="hero__slide"
            style={{ background: s.backgroundColor }}
            aria-hidden={k !== i}
            tabIndex={k === i ? 0 : -1}
          >
            <img className="hero__art" src={s.imageUrl} alt="" loading={k === 0 ? "eager" : "lazy"} />
            <div className="hero__copy">
              {s.discount ? <span className="hero__kicker">%{s.discount}&apos;e varan indirim</span> : null}
              <h2>{s.title}</h2>
              <p>{s.subtitle}</p>
              <span className="btn btn-light">
                {s.buttonText ?? "İncele"} <Icon name="chevronRight" size={16} />
              </span>
            </div>
          </Link>
        ))}
      </div>
      <button type="button" className="hero__nav hero__nav--prev" onClick={() => go(-1)} aria-label="Önceki">
        <Icon name="chevronLeft" />
      </button>
      <button type="button" className="hero__nav hero__nav--next" onClick={() => go(1)} aria-label="Sonraki">
        <Icon name="chevronRight" />
      </button>
      <div className="hero__dots">
        {slides.map((s, k) => (
          <button key={s.id} type="button" className={k === i ? "is-on" : ""} onClick={() => setI(k)} aria-label={`${k + 1}. kampanya`} />
        ))}
      </div>
    </section>
  );
}
