"use client";

import { useState } from "react";
import { useToast } from "../store/uiStore";

/** Demo: e-posta hiçbir yere gönderilmez, yalnızca teşekkür mesajı gösterilir. */
export function NewsletterForm() {
  const toast = useToast((s) => s.show);
  const [done, setDone] = useState(false);
  return (
    <form
      className="newsletter__form"
      aria-label="Bülten aboneliği"
      onSubmit={(e) => {
        e.preventDefault();
        setDone(true);
        toast({ title: "Abonelik alındı", body: "Demo sitede e-posta gönderilmez." });
      }}
    >
      <input className="input" type="email" placeholder="E-posta adresin" aria-label="E-posta" required disabled={done} />
      <button type="submit" className="btn btn-primary" disabled={done}>
        {done ? "Abone olundu ✓" : "Abone ol"}
      </button>
    </form>
  );
}
