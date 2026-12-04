// Ürün, kategori ve kampanya görsellerini public/media altına SVG olarak yazar.
// `npm run dev` ve `npm run build` öncesinde otomatik çalışır (predev/prebuild).
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bannerSvg, productSvg } from "../src/server/art.ts";
import { ART_SPECS, bannerSpecs } from "../src/server/catalog.ts";

const root = join(import.meta.dirname, "..", "public", "media");
rmSync(root, { recursive: true, force: true });
for (const d of ["p", "c", "b"]) mkdirSync(join(root, d), { recursive: true });

let n = 0;
const write = (rel: string, svg: string) => {
  writeFileSync(join(root, rel), svg);
  n++;
};

for (const [id, variants] of ART_SPECS) {
  for (let v = 0; v < 4; v++) write(`p/${id}-${v}.svg`, productSvg(variants[0], v));
  // Renk varyantı seçildiğinde ana görsel o renkte gösterilir.
  variants.slice(1).forEach((spec, i) => {
    write(`p/${id}-0-c${i + 1}.svg`, productSvg(spec, 0));
    write(`p/${id}-1-c${i + 1}.svg`, productSvg(spec, 1));
  });
}

const { campaigns, categories } = bannerSpecs();
for (const c of campaigns) write(`b/${c.id}.svg`, bannerSvg(c.items, c.bg));
for (const c of categories) write(`c/${c.id}.svg`, bannerSvg(c.items, c.bg, 400, 300));

console.log(`gen-media: ${n} görsel yazıldı → public/media`);
