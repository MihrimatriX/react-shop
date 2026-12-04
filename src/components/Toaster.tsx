"use client";

import Link from "next/link";
import { useToast } from "../store/uiStore";
import { Icon } from "./ui/Icon";

export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="toaster" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast${t.tone === "error" ? " toast--error" : ""}`}>
          {t.image ? <img src={t.image} alt="" width={48} height={48} /> : <Icon name={t.tone === "error" ? "x" : "check"} size={22} className="toast__icon" />}
          <div className="toast__text">
            <strong>{t.title}</strong>
            {t.body ? <span>{t.body}</span> : null}
          </div>
          {t.href ? (
            <Link href={t.href} className="toast__action" onClick={() => dismiss(t.id)}>
              {t.action ?? "Git"}
            </Link>
          ) : null}
          <button type="button" className="toast__close" onClick={() => dismiss(t.id)} aria-label="Kapat">
            <Icon name="x" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
