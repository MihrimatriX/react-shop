"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "../components/ui/Icon";
import { api, unwrap } from "../lib/api";
import { formatTry } from "../lib/format";
import { useAuthStore } from "../store/authStore";
import { useCart } from "../store/cartStore";
import type { ShippingMethod, ShippingMethodId } from "../types/api";

const newKey = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Sunucudaki kargo kuralının aynısı: özet ve 3D Secure tutarı birebir eşleşmeli. */
function feeFor(m: ShippingMethod | undefined, subtotal: number, freeShipping: boolean) {
  if (!m) return 0;
  if (freeShipping && m.id !== "express") return 0;
  if (m.freeOver != null && subtotal >= m.freeOver) return 0;
  return m.fee;
}

export function CheckoutPage() {
  const user = useAuthStore((s) => s.user)!;
  const router = useRouter();
  const qc = useQueryClient();
  const cart = useCart();
  const [addrPick, setAddrPick] = useState<number>();
  const [payPick, setPayPick] = useState<number>();
  const [ship, setShip] = useState<ShippingMethodId>("standard");
  const [notes, setNotes] = useState("");
  const [agree, setAgree] = useState(false);
  const [addAddr, setAddAddr] = useState(false);
  const [addCard, setAddCard] = useState(false);
  const [secure, setSecure] = useState<{ txId: string; phoneMasked: string; hint: string; amount: number } | null>(null);
  // Sayfa başına tek anahtar: ağ hatasında yeniden denemek aynı siparişi döndürür, ikincisini açmaz.
  const [idemKey] = useState(newKey);

  const addresses = useQuery({ queryKey: ["addresses"], queryFn: () => api.addresses.list(user.token, user.userId).then(unwrap) });
  const payments = useQuery({ queryKey: ["payments"], queryFn: () => api.payments.list(user.token, user.userId).then(unwrap) });
  const methods = useQuery({ queryKey: ["shippingMethods"], queryFn: () => api.checkout.shippingMethods().then(unwrap) });

  // Kullanıcı seçim yapmadıysa varsayılan adres / kart seçili gelir.
  const addrId = addrPick ?? addresses.data?.find((a) => a.isDefault)?.id ?? addresses.data?.[0]?.id;
  const payId = payPick ?? payments.data?.find((p) => p.isDefault)?.id ?? payments.data?.[0]?.id;

  const createAddr = useMutation({
    mutationFn: (fd: FormData) =>
      api.addresses
        .create(user.token, {
          title: String(fd.get("title") || "Adres"),
          fullAddress: String(fd.get("fullAddress")),
          city: String(fd.get("city")),
          district: String(fd.get("district")),
          postalCode: String(fd.get("postalCode") || ""),
          phoneNumber: String(fd.get("phoneNumber") || ""),
          isDefault: true,
        })
        .then(unwrap),
    onSuccess: (a) => {
      void qc.invalidateQueries({ queryKey: ["addresses"] });
      setAddrPick(a.id);
      setAddAddr(false);
    },
  });
  const createCard = useMutation({
    mutationFn: (fd: FormData) =>
      api.payments
        .create(user.token, {
          cardHolderName: fd.get("cardHolderName"),
          cardNumber: fd.get("cardNumber"),
          expiryMonth: Number(fd.get("expiryMonth")),
          expiryYear: Number(fd.get("expiryYear")),
          isDefault: true,
        })
        .then(unwrap),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: ["payments"] });
      setPayPick(p.id);
      setAddCard(false);
    },
  });

  const c = cart.data;
  const method = methods.data?.find((m) => m.id === ship);
  const fee = c ? feeFor(method, c.totalAmount, !!c.coupon?.freeShipping) : 0;
  const total = c ? Math.round((Math.max(0, c.totalAmount - (c.coupon?.discount ?? 0)) + fee) * 100) / 100 : 0;

  const start = useMutation({
    mutationFn: () => api.checkout.start3ds(user.token, total).then(unwrap),
    onSuccess: setSecure,
  });

  const order = useMutation({
    mutationFn: async (code: string) => {
      const { paymentToken } = await api.checkout.verify3ds(user.token, secure!.txId, code).then(unwrap);
      return api.orders
        .create(user.token, { shippingAddressId: addrId!, paymentMethodId: payId!, notes: notes || undefined, shippingMethod: ship, paymentToken }, idemKey)
        .then(unwrap);
    },
    onSuccess: (o) => {
      void qc.invalidateQueries({ queryKey: ["cart"] });
      void qc.invalidateQueries({ queryKey: ["orders"] });
      router.push(`/orders/detail?id=${o.id}&yeni=1`);
    },
  });

  if (cart.isError) return <p className="container page error">{cart.error.message}</p>;
  if (!c) return <div className="container page"><div className="skeleton skeleton--block" /></div>;
  if (c.items.length === 0 && !order.isSuccess) {
    return (
      <div className="container page">
        <div className="empty-state">
          <Icon name="cart" size={44} />
          <h1>Sepetin boş</h1>
          <Link href="/shop" className="btn btn-primary">
            Alışverişe başla
          </Link>
        </div>
      </div>
    );
  }

  const ready = !!addrId && !!payId && agree;
  const step = !addrId ? 1 : !payId ? 3 : 4;

  return (
    <div className="container page checkout">
      <ol className="steps" aria-label="Ödeme adımları">
        {["Sepet", "Adres", "Teslimat", "Ödeme"].map((s, i) => (
          <li key={s} className={i < step ? "is-done" : i === step ? "is-on" : ""}>
            <span>{i < step ? <Icon name="check" size={14} /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      <div className="cart">
        <div className="cart__main">
          <section className="panel-card">
            <header>
              <h2>
                <span className="num">1</span> Teslimat adresi
              </h2>
              <button type="button" className="link-btn" onClick={() => setAddAddr((v) => !v)}>
                {addAddr ? "Vazgeç" : "+ Yeni adres"}
              </button>
            </header>
            {addresses.isLoading ? <div className="skeleton skeleton--line" /> : null}
            <div className="option-grid">
              {addresses.data?.map((a) => (
                <label key={a.id} className={`option${addrId === a.id ? " is-on" : ""}`}>
                  <input type="radio" name="addr" checked={addrId === a.id} onChange={() => setAddrPick(a.id)} />
                  <span>
                    <strong>
                      <Icon name="pin" size={15} /> {a.title}
                    </strong>
                    <span className="muted small block">
                      {a.fullAddress}, {a.district}/{a.city}
                    </span>
                    {a.phoneNumber ? <span className="muted small block">{a.phoneNumber}</span> : null}
                  </span>
                </label>
              ))}
            </div>
            {addAddr || addresses.data?.length === 0 ? (
              <form
                className="form-grid inline-form"
                onSubmit={(e: FormEvent<HTMLFormElement>) => {
                  e.preventDefault();
                  createAddr.mutate(new FormData(e.currentTarget));
                }}
              >
                <div className="form-2col">
                  <label>
                    Adres başlığı
                    <input className="input" name="title" placeholder="Ev, İş…" />
                  </label>
                  <label>
                    Telefon
                    <input className="input" name="phoneNumber" inputMode="tel" placeholder="05xx xxx xx xx" />
                  </label>
                </div>
                <label>
                  Açık adres
                  <input className="input" name="fullAddress" required />
                </label>
                <div className="form-2col">
                  <label>
                    İl
                    <input className="input" name="city" required />
                  </label>
                  <label>
                    İlçe
                    <input className="input" name="district" required />
                  </label>
                </div>
                {createAddr.isError ? <p className="error">{createAddr.error.message}</p> : null}
                <button type="submit" className="btn btn-primary" disabled={createAddr.isPending}>
                  Adresi kaydet
                </button>
              </form>
            ) : null}
          </section>

          <section className="panel-card">
            <header>
              <h2>
                <span className="num">2</span> Teslimat seçeneği
              </h2>
            </header>
            <div className="option-grid option-grid--3">
              {methods.data?.map((m) => {
                const f = feeFor(m, c.totalAmount, !!c.coupon?.freeShipping);
                return (
                  <label key={m.id} className={`option${ship === m.id ? " is-on" : ""}`}>
                    <input type="radio" name="ship" checked={ship === m.id} onChange={() => setShip(m.id)} />
                    <span>
                      <strong>{m.label}</strong>
                      <span className="muted small block">{m.description}</span>
                      <span className="option__foot">
                        <span className="small">{m.eta}</span>
                        <b className={f === 0 ? "ok" : ""}>{f === 0 ? "Bedava" : formatTry(f)}</b>
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="panel-card">
            <header>
              <h2>
                <span className="num">3</span> Ödeme
              </h2>
              <button type="button" className="link-btn" onClick={() => setAddCard((v) => !v)}>
                {addCard ? "Vazgeç" : "+ Yeni kart"}
              </button>
            </header>
            <div className="option-grid">
              {payments.data?.map((p) => (
                <label key={p.id} className={`option option--card${payId === p.id ? " is-on" : ""}`}>
                  <input type="radio" name="pay" checked={payId === p.id} onChange={() => setPayPick(p.id)} />
                  <span className="cardviz">
                    <span className="cardviz__chip" />
                    <span className="cardviz__num">{p.cardNumber}</span>
                    <span className="cardviz__row">
                      <span>{p.cardHolderName}</span>
                      <span>
                        {p.expiryMonth ? String(p.expiryMonth).padStart(2, "0") : "--"}/{p.expiryYear ? String(p.expiryYear).slice(-2) : "--"}
                      </span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {addCard || payments.data?.length === 0 ? (
              <form
                className="form-grid inline-form"
                onSubmit={(e: FormEvent<HTMLFormElement>) => {
                  e.preventDefault();
                  createCard.mutate(new FormData(e.currentTarget));
                }}
              >
                <p className="notice small">Demo ortamı: gerçek kart bilgisi girmeyin. Örnek: 4242 4242 4242 4242</p>
                <label>
                  Kart üzerindeki isim
                  <input className="input" name="cardHolderName" autoComplete="off" required />
                </label>
                <label>
                  Kart numarası
                  <input className="input" name="cardNumber" inputMode="numeric" autoComplete="off" minLength={12} maxLength={23} required />
                </label>
                <div className="form-2col">
                  <label>
                    Ay
                    <input className="input" name="expiryMonth" type="number" min={1} max={12} defaultValue={12} required />
                  </label>
                  <label>
                    Yıl
                    <input className="input" name="expiryYear" type="number" min={2026} max={2040} defaultValue={2029} required />
                  </label>
                </div>
                {createCard.isError ? <p className="error">{createCard.error.message}</p> : null}
                <button type="submit" className="btn btn-primary" disabled={createCard.isPending}>
                  Kartı kaydet
                </button>
              </form>
            ) : null}
            <label className="order-note">
              Sipariş notu (isteğe bağlı)
              <textarea className="input" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Kapı şifresi, teslimat saati…" />
            </label>
          </section>
        </div>

        <aside className="summary">
          <h2>Sipariş özeti</h2>
          <ul className="summary__items">
            {c.items.map((it) => (
              <li key={it.lineId}>
                <img src={it.productImageUrl} alt="" width={48} height={48} />
                <span>
                  {it.productName}
                  <small className="muted">
                    {it.quantity} adet{it.color ? ` · ${it.color}` : ""}
                    {it.size ? ` · ${it.size}` : ""}
                  </small>
                </span>
                <b>{formatTry(it.totalPrice)}</b>
              </li>
            ))}
          </ul>
          <dl>
            <div>
              <dt>Ara toplam</dt>
              <dd>{formatTry(c.totalAmount)}</dd>
            </div>
            {c.coupon && c.coupon.discount > 0 ? (
              <div className="ok">
                <dt>Kupon ({c.coupon.code})</dt>
                <dd>−{formatTry(c.coupon.discount)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Kargo ({method?.label ?? "Standart"})</dt>
              <dd>{fee ? formatTry(fee) : <span className="ok">Bedava</span>}</dd>
            </div>
            <div className="summary__total">
              <dt>Ödenecek tutar</dt>
              <dd>{formatTry(total)}</dd>
            </div>
          </dl>
          <label className="check agree">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>
              <a href="#" onClick={(e) => e.preventDefault()}>Ön bilgilendirme formu</a> ve <a href="#" onClick={(e) => e.preventDefault()}>mesafeli satış sözleşmesini</a> okudum, onaylıyorum.
            </span>
          </label>
          {start.isError ? <p className="error">{start.error.message}</p> : null}
          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!ready || start.isPending || order.isPending} onClick={() => start.mutate()}>
            <Icon name="lock" size={16} /> {formatTry(total)} öde
          </button>
          {!ready ? (
            <p className="muted small summary__note">
              {!addrId ? "Bir teslimat adresi seç. " : ""}
              {!payId ? "Bir kart seç. " : ""}
              {!agree ? "Sözleşmeyi onayla." : ""}
            </p>
          ) : null}
        </aside>
      </div>

      {secure ? (
        <ThreeDSecure
          amount={secure.amount}
          phone={secure.phoneMasked}
          hint={secure.hint}
          card={payments.data?.find((p) => p.id === payId)?.cardNumber ?? ""}
          pending={order.isPending || order.isSuccess}
          error={order.error?.message}
          onSubmit={(code) => order.mutate(code)}
          onClose={() => {
            setSecure(null);
            order.reset();
          }}
        />
      ) : null}
    </div>
  );
}

/** Banka 3D Secure ekranını taklit eden modal. Kod: 123456 */
function ThreeDSecure(props: { amount: number; phone: string; hint: string; card: string; pending: boolean; error?: string; onSubmit: (code: string) => void; onClose: () => void }) {
  const [code, setCode] = useState("");
  const [left, setLeft] = useState(180);
  const input = useRef<HTMLInputElement>(null);
  const close = useRef(props.onClose);
  useEffect(() => {
    close.current = props.onClose;
  });
  useEffect(() => {
    input.current?.focus();
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(t);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="tds-title">
      <div className="modal__card tds">
        <div className="tds__bank">
          <span>
            <Icon name="shield" size={18} /> DemoBank
          </span>
          <span className="tds__brand">3D Secure</span>
        </div>
        <h2 id="tds-title">Ödemeyi onayla</h2>
        <dl className="tds__facts">
          <dt>Üye işyeri</dt>
          <dd>KapıdaMart</dd>
          <dt>Tutar</dt>
          <dd>
            <b>{formatTry(props.amount)}</b>
          </dd>
          <dt>Kart</dt>
          <dd>{props.card}</dd>
        </dl>
        <p className="small">
          {props.phone} numaralı telefona gönderilen 6 haneli doğrulama kodunu gir.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 6) props.onSubmit(code);
          }}
        >
          <input
            ref={input}
            className="input tds__code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            aria-label="Doğrulama kodu"
            placeholder="••••••"
          />
          <p className="notice small">{props.hint}</p>
          {props.error ? <p className="error small">{props.error}</p> : null}
          <button type="submit" className="btn btn-primary btn-block" disabled={code.length !== 6 || props.pending || left === 0}>
            {props.pending ? "Onaylanıyor…" : "Onayla"}
          </button>
        </form>
        <div className="tds__foot">
          <span className="muted small">
            Kalan süre {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
          <button type="button" className="link-btn small" onClick={props.onClose} disabled={props.pending}>
            İptal
          </button>
        </div>
      </div>
    </div>
  );
}
