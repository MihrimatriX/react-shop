"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { api, unwrap } from "../lib/api";
import { formatTry } from "../lib/format";
import { Icon } from "./ui/Icon";

const POPULAR = ["kulaklık", "sneaker", "nevresim", "kahve", "akıllı saat", "yoga matı"];

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Yazdıkça öneri gösteren arama kutusu (combobox). Klavye: ↑ ↓ Enter Esc. */
export function SearchBox() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const dq = useDebounced(q.trim(), 180);
  const listId = useId();
  const wrap = useRef<HTMLFormElement>(null);

  const s = useQuery({
    queryKey: ["suggest", dq],
    queryFn: () => api.products.suggest(dq).then(unwrap),
    enabled: dq.length >= 2,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const products = dq.length >= 2 ? (s.data?.products ?? []) : [];
  const go = (href: string) => {
    setOpen(false);
    setActive(-1);
    router.push(href);
  };

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (active >= 0 && products[active]) return go(`/product/${products[active].id}`);
    const term = q.trim();
    go(term ? `/shop?q=${encodeURIComponent(term)}` : "/shop");
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(products.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(-1, a - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <form ref={wrap} className={`search${open ? " is-open" : ""}`} role="search" onSubmit={onSubmit}>
      <Icon name="search" className="search__icon" />
      <input
        name="q"
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        placeholder="Ürün, kategori veya marka ara"
        aria-label="Ürün ara"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      />
      <button type="submit" className="search__btn">Ara</button>

      {open ? (
        <div className="search__panel" id={listId} role="listbox">
          {dq.length < 2 ? (
            <div className="search__group">
              <span className="search__label">Popüler aramalar</span>
              <div className="chips">
                {POPULAR.map((t) => (
                  <button key={t} type="button" className="chip" onClick={() => go(`/shop?q=${encodeURIComponent(t)}`)}>
                    <Icon name="search" size={13} /> {t}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {s.data?.categories.length || s.data?.brands.length ? (
                <div className="search__group chips">
                  {s.data.categories.map((c) => (
                    <button key={c.id} type="button" className="chip chip--cat" onClick={() => go(`/shop?categoryId=${c.id}`)}>
                      {c.categoryName} kategorisi
                    </button>
                  ))}
                  {s.data.brands.map((b) => (
                    <button key={b} type="button" className="chip" onClick={() => go(`/shop?brands=${encodeURIComponent(b)}`)}>
                      {b} markası
                    </button>
                  ))}
                </div>
              ) : null}
              {products.length ? (
                <ul className="search__list">
                  {products.map((p, i) => (
                    <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                      <Link href={`/product/${p.id}`} className={i === active ? "is-active" : ""} onClick={() => setOpen(false)}>
                        <img src={p.imageUrl} alt="" width={44} height={44} />
                        <span>
                          {p.productName}
                          <small>{p.categoryName}</small>
                        </span>
                        <b>{formatTry(p.price)}</b>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : s.isFetching ? (
                <p className="search__empty">Aranıyor…</p>
              ) : (
                <p className="search__empty">“{dq}” için öneri yok. Enter ile tüm sonuçlarda ara.</p>
              )}
              <button type="submit" className="search__all">
                “{q.trim()}” için tüm sonuçları gör <Icon name="chevronRight" size={14} />
              </button>
            </>
          )}
        </div>
      ) : null}
    </form>
  );
}
