import { Suspense } from "react";
import { AdminProducts } from "@/views/admin/AdminProducts";

export default function Page() {
  return (
    <Suspense>
      <AdminProducts />
    </Suspense>
  );
}
