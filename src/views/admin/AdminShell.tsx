"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProtectedRoute } from "../../components/ProtectedRoute";
import { Icon } from "../../components/ui/Icon";
import { useAuthStore } from "../../store/authStore";

const NAV = [
  ["/admin", "Genel bakış", "chart"],
  ["/admin/orders", "Siparişler", "box"],
  ["/admin/products", "Ürünler", "tag"],
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AdminGate>{children}</AdminGate>
    </ProtectedRoute>
  );
}

function AdminGate({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const pathname = usePathname();
  if (user?.role !== "admin") {
    return (
      <div className="container page">
        <div className="empty-state">
          <Icon name="lock" size={40} />
          <h1>Bu alan mağaza yöneticileri içindir</h1>
          <p className="muted">Demo yönetici hesabı: admin@kapidamart.com / admin123</p>
          <Link href="/login?from=%2Fadmin" className="btn btn-primary">
            Yönetici olarak giriş yap
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="container page admin">
      <aside className="admin__nav">
        <span className="admin__title">
          <Icon name="store" size={18} /> Satıcı paneli
        </span>
        {NAV.map(([href, label, icon]) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
            <Icon name={icon} size={18} /> {label}
          </Link>
        ))}
      </aside>
      <div className="admin__main">{children}</div>
    </div>
  );
}
