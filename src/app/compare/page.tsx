import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { ComparePage } from "@/views/ComparePage";

export const metadata: Metadata = pageMeta({
  title: "Karşılaştır",
  description: "Ürünleri yan yana karşılaştırın.",
  path: "/compare",
  index: false,
});

export default function Page() {
  return <ComparePage />;
}
