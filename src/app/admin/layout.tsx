import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { AdminShell } from "@/views/admin/AdminShell";

export const metadata: Metadata = pageMeta({ title: "Satıcı paneli", path: "/admin", index: false });

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
