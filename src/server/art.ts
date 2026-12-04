// Ürün görselleri: her ürün kendi türüne uygun, deterministik bir SVG çizimiyle gösterilir.
// Dış görsel servisine (picsum vb.) bağımlılık yok; GitHub Pages'te de aynı görseller üretilir.
// Gerçek fotoğraflara geçmek için Product.images alanını fotoğraf URL'leriyle doldurmak yeterli.

export type Art =
  // Elektronik / telefon
  | "tv" | "soundbar" | "speaker" | "powerbank" | "charger" | "webcam" | "cable" | "mouse"
  | "phone" | "case" | "earbuds" | "watch" | "selfie" | "holder"
  // Giyim / ayakkabı
  | "tee" | "polo" | "hoodie" | "shirt" | "pants" | "dress" | "coat"
  | "sneaker" | "runner" | "oxford" | "slipper" | "boot" | "cleat" | "sandal"
  // Ambalaj
  | "box" | "bag" | "bottle" | "pump" | "jerrycan" | "jar" | "tube" | "dropper" | "perfume" | "lipbalm"
  | "mascara" | "carton" | "bar" | "rolls" | "tray" | "wipes" | "book" | "ream" | "cartridge"
  // Ev / bahçe / hobi
  | "plates" | "pot" | "bedding" | "towels" | "rug" | "desk" | "lamp" | "chair" | "officechair"
  | "shears" | "hose" | "mower" | "solarlamp" | "bin" | "gloves" | "planters"
  | "collar" | "scratcher" | "bowl" | "balls" | "lintroller"
  | "guitar" | "ukulele" | "keyboard" | "drums" | "mic" | "metronome" | "amp"
  | "printer" | "laminator" | "stapler" | "notebook" | "organizer"
  | "drill" | "screwdrivers" | "paintroller" | "level" | "reel" | "bulb" | "caulkgun"
  | "wiper" | "seatcover" | "jumpstarter"
  | "yogamat" | "dumbbell" | "treadmill" | "football" | "thermos" | "sportbag" | "bands" | "helmet"
  | "stroller" | "pacifier" | "babybottle" | "pillow" | "playmat"
  | "bricks" | "blocks" | "rccar" | "robot" | "teddy" | "crib" | "cards" | "puzzle";

export type ArtSpec = {
  art: Art;
  /** Ürünün ana rengi (renk varyantı veya marka rengi) */
  color: string;
  /** İkincil renk: etiket, detay */
  accent: string;
  /** Kategori fon rengi */
  bg: string;
  brand: string;
  /** Ambalaj üstündeki kısa ürün adı */
  label: string;
  /** Ambalaj alt satırı (gramaj vb.) */
  sub?: string;
};

// ---------------------------------------------------------------- renk yardımcıları

function hex(h: string): [number, number, number] {
  const n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]: [number, number, number]) {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}
/** amt > 0 açar, < 0 koyulaştırır (-1..1) */
export function shade(h: string, amt: number) {
  const [r, g, b] = hex(h);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  return toHex([r + (t - r) * p, g + (t - g) * p, b + (t - b) * p]);
}
function luminance(h: string) {
  const [r, g, b] = hex(h);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
const onColor = (h: string) => (luminance(h) > 0.62 ? "#1f2937" : "#ffffff");

export function xml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ---------------------------------------------------------------- çizim yardımcıları

const FONT = `font-family="'DM Sans','Segoe UI',Arial,sans-serif"`;

type C = {
  m: string; d: string; dd: string; l: string; a: string; ad: string; on: string; onA: string;
  brand: string; label: string; sub: string;
};

const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circ = (x: number, y: number, r: number, fill: string, extra = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const ell = (x: number, y: number, rx: number, ry: number, fill: string, extra = "") =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const path = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d: string, stroke: string, w: number, extra = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const text = (x: number, y: number, s: string, size: number, fill: string, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" ${extra.includes("font-weight") ? "" : `font-weight="800"`} ${FONT} ${extra}>${xml(s)}</text>`;

/** Uzun etiketi en fazla iki satıra böler. */
function wrap(s: string, max: number): string[] {
  const words = s.split(" ");
  const out: string[] = [""];
  for (const w of words) {
    const cur = out[out.length - 1];
    if ((cur + " " + w).trim().length > max && cur) out.push(w);
    else out[out.length - 1] = (cur + " " + w).trim();
  }
  if (out.length > 2) return [out[0], out.slice(1).join(" ").slice(0, max - 1) + "…"];
  return out;
}

/** Ambalaj etiketi: marka + ürün adı + alt satır */
function label(c: C, cx: number, y: number, w: number, opts: { fill?: string; ink?: string; size?: number } = {}) {
  const fill = opts.fill ?? "#ffffff";
  const ink = opts.ink ?? c.dd;
  const size = opts.size ?? Math.max(13, Math.min(26, w / 7));
  const lines = wrap(c.label, Math.max(8, Math.floor(w / (size * 0.62))));
  const h = size * 1.5 + lines.length * size * 1.15 + (c.sub ? size * 1.2 : 0) + 14;
  let out = rect(cx - w / 2, y, w, h, 10, fill, `opacity="0.96"`);
  out += text(cx, y + size * 1.25, c.brand.toUpperCase(), size * 0.78, c.a, `letter-spacing="1.5"`);
  lines.forEach((l, i) => (out += text(cx, y + size * 1.3 + (i + 1) * size * 1.12, l, size, ink)));
  if (c.sub) out += text(cx, y + h - 10, c.sub, size * 0.72, shade(ink, 0.35), `font-weight="600"`);
  return out;
}

// ---------------------------------------------------------------- arketipler

const D: Record<Art, (c: C) => string> = {
  // ---------- Elektronik
  tv: (c) =>
    rect(70, 120, 460, 280, 14, "#111827") +
    rect(82, 132, 436, 256, 6, "url(#scr)") +
    path("M82 330 L200 250 L280 300 L380 220 L518 320 L518 388 L82 388 Z", shade(c.a, -0.25), `opacity="0.55"`) +
    circ(430, 190, 30, "#fde68a", `opacity="0.9"`) +
    rect(285, 400, 30, 40, 4, "#374151") +
    rect(200, 436, 200, 14, 7, "#1f2937") +
    text(300, 418, c.brand, 11, "#9ca3af"),
  soundbar: (c) =>
    rect(60, 230, 480, 90, 45, "url(#m)") +
    rect(80, 248, 440, 54, 27, c.dd, `opacity="0.35"`) +
    Array.from({ length: 34 }, (_, i) => circ(108 + (i % 17) * 24, 262 + Math.floor(i / 17) * 26, 4, c.dd)).join("") +
    rect(380, 350, 130, 150, 18, "url(#m)") +
    circ(445, 425, 42, c.dd) + circ(445, 425, 26, shade(c.dd, 0.2)) +
    text(300, 340, c.brand, 14, c.d),
  speaker: (c) =>
    rect(190, 120, 220, 360, 110, "url(#m)") +
    Array.from({ length: 60 }, (_, i) => circ(222 + (i % 8) * 22, 190 + Math.floor(i / 8) * 26, 4.5, c.dd, `opacity="0.55"`)).join("") +
    rect(250, 150, 100, 18, 9, c.a) +
    rect(390, 160, 26, 260, 12, c.dd, `opacity="0.6"`) +
    text(300, 445, c.brand, 20, c.on),
  powerbank: (c) =>
    rect(170, 110, 260, 380, 36, "url(#m)") +
    rect(190, 130, 220, 340, 26, c.l, `opacity="0.25"`) +
    [0, 1, 2, 3].map((i) => circ(260 + i * 26, 420, 7, i < 3 ? "#22c55e" : c.dd)).join("") +
    rect(240, 92, 50, 22, 6, "#111827") + rect(310, 92, 50, 22, 6, "#111827") +
    text(300, 260, c.brand, 30, c.on) + text(300, 300, "20000 mAh", 18, c.on, `font-weight="600"`),
  charger: (c) =>
    rect(200, 200, 200, 200, 36, "url(#m)") +
    rect(240, 150, 20, 60, 6, "#9ca3af") + rect(340, 150, 20, 60, 6, "#9ca3af") +
    rect(270, 380, 60, 40, 8, c.dd) +
    line("M300 420 C300 500 160 470 150 540", c.m, 14) +
    text(300, 300, c.brand, 24, c.on) + text(300, 335, "65W", 22, c.a),
  webcam: (c) =>
    ell(300, 250, 170, 100, "url(#m)") +
    circ(300, 250, 66, "#111827") + circ(300, 250, 46, "url(#lens)") + circ(285, 235, 12, "#ffffff", `opacity="0.5"`) +
    circ(420, 230, 7, "#22c55e") +
    path("M250 340 L350 340 L380 470 L220 470 Z", c.d) + rect(200, 460, 200, 22, 10, c.dd),
  cable: (c) =>
    line("M160 450 C80 300 300 220 300 320 C300 420 520 360 450 180", c.m, 22) +
    line("M160 450 C80 300 300 220 300 320 C300 420 520 360 450 180", c.l, 6, `opacity="0.5"`) +
    rect(130, 440, 60, 90, 12, c.dd) + rect(145, 520, 30, 30, 4, "#9ca3af") +
    rect(420, 100, 60, 90, 12, c.dd) + rect(432, 70, 36, 36, 4, "#9ca3af"),
  mouse: (c) =>
    path("M300 110 C400 110 430 220 430 320 C430 440 370 500 300 500 C230 500 170 440 170 320 C170 220 200 110 300 110 Z", "url(#m)") +
    line("M300 110 L300 260", c.dd, 4) + line("M170 260 Q300 290 430 260", c.dd, 3, `opacity="0.5"`) +
    rect(288, 160, 24, 56, 12, c.dd) + text(300, 420, c.brand, 18, c.on),
  phone: (c) =>
    rect(185, 70, 230, 460, 40, "#111827") + rect(195, 80, 210, 440, 32, "url(#scr)") +
    rect(260, 92, 80, 20, 10, "#111827") +
    text(300, 210, "09:41", 46, "#ffffff", `font-weight="300"`) +
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => rect(220 + (i % 4) * 44, 300 + Math.floor(i / 4) * 56, 34, 34, 10, "#ffffff", `opacity="${0.25 + (i % 3) * 0.12}"`)).join("") +
    rect(260, 500, 80, 6, 3, "#ffffff", `opacity="0.7"`) +
    rect(400, 160, 22, 70, 6, c.m),
  case: (c) =>
    rect(185, 70, 230, 460, 40, "url(#m)", `opacity="0.92"`) +
    rect(205, 95, 110, 120, 28, c.dd) + circ(238, 128, 22, "#111827") + circ(282, 128, 22, "#111827") + circ(238, 180, 22, "#111827") +
    circ(238, 128, 12, "url(#lens)") + circ(282, 128, 12, "url(#lens)") + circ(238, 180, 12, "url(#lens)") +
    text(300, 340, c.brand, 22, c.on, `opacity="0.7"`),
  earbuds: (c) =>
    rect(180, 250, 240, 200, 70, "url(#m)") + line("M185 320 L415 320", c.d, 3) +
    circ(300, 400, 8, "#22c55e") +
    path("M215 190 C215 140 275 140 275 190 L268 290 L248 290 Z", c.l, `stroke="${c.d}" stroke-width="3"`) +
    path("M325 190 C325 140 385 140 385 190 L378 290 L358 290 Z", c.l, `stroke="${c.d}" stroke-width="3"`) +
    text(300, 375, c.brand, 18, c.on),
  watch: (c) =>
    rect(240, 60, 120, 480, 40, c.m) + rect(240, 60, 120, 480, 40, "url(#m)") +
    rect(195, 170, 210, 250, 54, "#111827") + rect(208, 183, 184, 224, 44, "url(#scr)") +
    text(300, 285, "10:09", 44, "#ffffff", `font-weight="300"`) +
    path("M240 330 A60 60 0 0 1 360 330", "none", `stroke="#22c55e" stroke-width="10" stroke-linecap="round"`) +
    rect(400, 250, 16, 46, 6, "#6b7280"),
  selfie: (c) =>
    line("M300 520 L300 220", "#6b7280", 18) + rect(282, 400, 36, 130, 16, c.dd) +
    rect(210, 90, 180, 130, 18, "#111827") + rect(218, 98, 164, 114, 12, "url(#scr)") +
    rect(245, 205, 110, 26, 10, c.m) + circ(300, 455, 12, c.a),
  holder: (c) =>
    rect(230, 380, 140, 70, 18, c.dd) + rect(280, 300, 40, 90, 12, c.d) +
    rect(190, 110, 220, 200, 26, "url(#m)") + rect(170, 160, 30, 100, 10, c.dd) + rect(400, 160, 30, 100, 10, c.dd) +
    circ(300, 210, 40, c.dd, `opacity="0.4"`),

  // ---------- Giyim
  tee: (c) =>
    path("M220 110 L170 120 L80 200 L130 270 L175 240 L175 500 L425 500 L425 240 L470 270 L520 200 L430 120 L380 110 C360 150 240 150 220 110 Z", "url(#m)") +
    path("M220 110 C240 150 360 150 380 110", "none", `stroke="${c.d}" stroke-width="10"`) +
    line("M175 240 L175 500", c.d, 2, `opacity="0.4"`) + line("M425 240 L425 500", c.d, 2, `opacity="0.4"`),
  polo: (c) =>
    path("M220 110 L170 120 L80 200 L130 270 L175 240 L175 500 L425 500 L425 240 L470 270 L520 200 L430 120 L380 110 L300 170 Z", "url(#m)") +
    path("M220 110 L300 170 L380 110 L360 95 L300 140 L240 95 Z", c.d) +
    line("M300 170 L300 250", c.d, 4) + circ(300, 200, 5, c.l) + circ(300, 230, 5, c.l) +
    rect(380, 280, 26, 20, 4, c.a),
  hoodie: (c) =>
    path("M215 130 L160 150 L85 330 L95 480 L150 480 L170 330 L175 520 L425 520 L430 330 L450 480 L505 480 L515 330 L440 150 L385 130 C385 60 215 60 215 130 Z", "url(#m)") +
    path("M215 130 C215 80 385 80 385 130 C385 190 215 190 215 130 Z", c.d) +
    line("M280 180 L275 260", c.l, 5) + line("M320 180 L325 260", c.l, 5) +
    path("M230 380 L370 380 L390 450 L210 450 Z", c.d, `opacity="0.55"`),
  shirt: (c) =>
    path("M220 100 L170 115 L95 320 L150 340 L180 230 L180 510 L420 510 L420 230 L450 340 L505 320 L430 115 L380 100 L300 160 Z", "url(#m)") +
    path("M220 100 L300 160 L270 190 L240 120 Z M380 100 L300 160 L330 190 L360 120 Z", c.l) +
    line("M300 160 L300 510", c.d, 3) +
    [0, 1, 2, 3, 4].map((i) => circ(308, 210 + i * 60, 5, c.d)).join("") +
    rect(330, 250, 55, 60, 6, c.d, `opacity="0.25"`),
  pants: (c) =>
    path("M200 90 L400 90 L430 520 L330 520 L300 220 L270 520 L170 520 Z", "url(#m)") +
    rect(200, 90, 200, 36, 4, c.d) + rect(292, 96, 16, 24, 3, "#d4a017") +
    line("M215 130 Q240 190 285 150", c.l, 4, `opacity="0.6"`) + line("M385 130 Q360 190 315 150", c.l, 4, `opacity="0.6"`) +
    line("M300 126 L300 220", c.d, 3),
  dress: (c) =>
    path("M245 90 L270 90 C280 130 320 130 330 90 L355 90 L370 200 L340 250 L470 520 L130 520 L260 250 L230 200 Z", "url(#m)") +
    rect(255, 240, 90, 18, 6, c.d) +
    [0, 1, 2, 3, 4, 5].map((i) => circ(210 + i * 40, 420 + (i % 2) * 40, 10, c.l, `opacity="0.6"`)).join(""),
  coat: (c) =>
    path("M220 90 L160 110 L100 330 L120 500 L170 500 L185 300 L190 530 L410 530 L415 300 L430 500 L480 500 L500 330 L440 110 L380 90 L300 200 Z", "url(#m)") +
    path("M220 90 L300 200 L250 260 L200 130 Z M380 90 L300 200 L350 260 L400 130 Z", c.d) +
    rect(190, 320, 220, 22, 4, c.d) + rect(285, 316, 30, 30, 4, "#d4a017") +
    [0, 1, 2].map((i) => circ(270, 380 + i * 50, 7, c.dd) + circ(330, 380 + i * 50, 7, c.dd)).join(""),

  // ---------- Ayakkabı
  sneaker: (c) => shoe(c, "sneaker"),
  runner: (c) => shoe(c, "runner"),
  oxford: (c) => shoe(c, "oxford"),
  slipper: (c) =>
    ell(300, 420, 220, 60, c.dd) + ell(300, 405, 215, 55, "url(#m)") +
    path("M180 400 C200 300 330 280 360 330 L380 400 Z", c.a) + line("M200 390 C230 330 330 320 360 360", c.l, 4, `opacity="0.6"`),
  boot: (c) =>
    path("M200 100 L330 100 L340 330 C420 330 500 360 510 430 L510 470 L170 470 L170 380 Z", "url(#m)") +
    rect(160, 460, 360, 40, 12, "#1f2937") +
    [0, 1, 2, 3, 4].map((i) => line(`M240 ${150 + i * 40} L320 ${150 + i * 40}`, c.l, 4)).join("") +
    rect(200, 100, 130, 30, 6, c.d),
  cleat: (c) =>
    shoe(c, "runner") + [0, 1, 2, 3, 4, 5].map((i) => path(`M${150 + i * 55} 470 l12 30 l12 -30 Z`, "#111827")).join(""),
  sandal: (c) =>
    ell(300, 430, 230, 50, c.dd) + ell(300, 415, 225, 45, shade(c.m, 0.3)) +
    path("M150 410 C170 330 230 330 250 410", "none", `stroke="${c.m}" stroke-width="26"`) +
    path("M260 410 C290 300 380 300 400 410", "none", `stroke="${c.m}" stroke-width="26"`) +
    rect(390, 360, 24, 30, 4, "#d4a017"),

  // ---------- Ambalaj
  box: (c) =>
    path("M120 170 L330 120 L480 170 L480 470 L270 520 L120 470 Z", c.d) +
    path("M120 170 L270 220 L270 520 L120 470 Z", "url(#m)") +
    path("M270 220 L480 170 L480 470 L270 520 Z", c.dd) +
    path("M120 170 L330 120 L480 170 L270 220 Z", c.l) +
    `<g transform="matrix(1 0.33 0 1 0 0)">${label(c, 195, 195, 130, { size: 16 })}</g>` +
    `<g transform="matrix(1 -0.24 0 1 0 0)">${text(375, 400, c.brand, 22, c.onA === "#ffffff" ? "#ffffff" : c.a)}</g>`,
  bag: (c) =>
    path("M170 130 L430 130 L450 490 C450 510 440 520 420 520 L180 520 C160 520 150 510 150 490 Z", "url(#m)") +
    rect(170, 110, 260, 30, 6, c.d) + line("M180 125 L420 125", c.dd, 2, `stroke-dasharray="6 6"`) +
    label(c, 300, 230, 220),
  bottle: (c) =>
    rect(270, 70, 60, 50, 8, c.a) + path("M265 120 L335 120 L340 170 C400 190 410 230 410 270 L410 500 C410 515 400 525 385 525 L215 525 C200 525 190 515 190 500 L190 270 C190 230 200 190 260 170 Z", "url(#m)") +
    rect(205, 200, 14, 300, 7, "#ffffff", `opacity="0.25"`) + label(c, 300, 310, 190),
  pump: (c) =>
    rect(286, 70, 28, 70, 6, c.a) + rect(286, 70, 110, 24, 8, c.a) + rect(270, 130, 60, 40, 8, c.ad) +
    rect(200, 165, 200, 360, 50, "url(#m)") + rect(215, 185, 14, 300, 7, "#ffffff", `opacity="0.25"`) + label(c, 300, 270, 170),
  jerrycan: (c) =>
    path("M160 150 L360 150 L360 110 L420 110 L440 150 L450 500 C450 515 440 525 425 525 L175 525 C160 525 150 515 150 500 Z", "url(#m)") +
    rect(370, 80, 60, 34, 8, c.a) + rect(180, 170, 140, 40, 18, "none", `stroke="${c.d}" stroke-width="18"`) +
    label(c, 300, 270, 230, { fill: c.a, ink: "#ffffff" }),
  jar: (c) =>
    rect(190, 190, 220, 60, 14, c.a) + rect(180, 240, 240, 250, 40, "url(#m)") +
    rect(195, 260, 14, 200, 7, "#ffffff", `opacity="0.3"`) + label(c, 300, 300, 190),
  tube: (c) =>
    path("M200 110 L400 110 L370 470 L230 470 Z", "url(#m)") + rect(195, 92, 210, 26, 4, c.d) +
    rect(255, 470, 90, 60, 10, c.a) + label(c, 300, 200, 150, { size: 16 }),
  dropper: (c) =>
    ell(300, 105, 34, 44, "#111827") + rect(270, 140, 60, 70, 8, "#d1d5db") +
    rect(215, 205, 170, 300, 34, "url(#m)", `opacity="0.92"`) + rect(228, 225, 12, 250, 6, "#ffffff", `opacity="0.35"`) + label(c, 300, 300, 140, { size: 16 }),
  perfume: (c) =>
    rect(260, 90, 80, 80, 10, "#d4a017") + rect(280, 160, 40, 30, 4, "#b8860b") +
    rect(180, 185, 240, 300, 30, "url(#m)", `opacity="0.9"`) + rect(205, 210, 190, 250, 20, "#ffffff", `opacity="0.18"`) +
    text(300, 330, c.brand, 26, c.on) + text(300, 370, "EAU DE PARFUM", 13, c.on, `letter-spacing="3"`),
  lipbalm: (c) =>
    rect(250, 140, 100, 120, 20, c.l) + rect(240, 250, 120, 270, 22, "url(#m)") +
    text(300, 400, c.brand, 16, c.on, `transform="rotate(-90 300 400)"`),
  mascara: (c) =>
    rect(270, 60, 60, 200, 22, "#111827") + rect(266, 250, 68, 24, 4, "#d4a017") +
    rect(262, 270, 76, 270, 26, "url(#m)") + text(300, 420, c.brand, 16, c.on, `transform="rotate(-90 300 420)"`),
  carton: (c) =>
    path("M200 170 L300 90 L400 170 Z", c.l) + rect(275, 70, 40, 34, 6, c.a) +
    rect(200, 170, 200, 350, 6, "url(#m)") + path("M400 170 L450 210 L450 520 L400 520 Z", c.d) + label(c, 300, 260, 170),
  bar: (c) =>
    `<g transform="rotate(-12 300 300)">` + rect(110, 220, 380, 170, 12, "url(#m)") + rect(110, 220, 120, 170, 12, c.a) +
    label(c, 360, 240, 200, { fill: "transparent", ink: c.on }) + `</g>`,
  rolls: (c) =>
    rect(140, 160, 320, 360, 24, "url(#m)", `opacity="0.35"`) +
    [0, 1, 2, 3, 4, 5].map((i) => circ(200 + (i % 3) * 100, 250 + Math.floor(i / 3) * 110, 48, "#ffffff", `stroke="#e5e7eb" stroke-width="3"`) + circ(200 + (i % 3) * 100, 250 + Math.floor(i / 3) * 110, 14, "#e5e7eb")).join("") +
    label(c, 300, 400, 240, { fill: c.m, ink: c.on }),
  tray: (c) =>
    [0, 1, 2].map((i) => rect(140 + i * 110, 180 + (i % 2) * 20, 100, 300, 14, "url(#m)") + rect(140 + i * 110, 180 + (i % 2) * 20, 100, 26, 10, "#d1d5db")).join("") +
    label(c, 300, 300, 280),
  wipes: (c) =>
    rect(110, 210, 380, 230, 50, "url(#m)") + ell(300, 250, 90, 26, c.a) + label(c, 300, 300, 240),
  book: (c) =>
    rect(178, 88, 272, 420, 6, c.dd) + rect(160, 80, 270, 420, 6, "url(#m)") + rect(160, 80, 20, 420, 0, c.d) +
    rect(205, 140, 200, 2, 0, c.on, `opacity="0.6"`) +
    wrap(c.label, 13).map((l, i) => text(300, 220 + i * 40, l, 32, c.on)).join("") +
    circ(300, 360, 46, c.a, `opacity="0.85"`) +
    text(300, 440, c.sub, 18, c.on, `font-weight="600"`) + text(300, 480, c.brand.toUpperCase(), 12, c.on, `letter-spacing="2"`),
  ream: (c) =>
    path("M120 220 L340 170 L480 220 L260 270 Z", c.l) + path("M120 220 L260 270 L260 450 L120 400 Z", "url(#m)") +
    path("M260 270 L480 220 L480 400 L260 450 Z", c.d) +
    `<g transform="matrix(1 0.36 0 1 0 0)">${text(190, 260, c.brand, 20, c.on)}${text(190, 300, "A4 · 80 g", 18, c.on)}</g>`,
  cartridge: (c) =>
    rect(200, 140, 200, 300, 18, "#1f2937") + rect(200, 140, 200, 60, 18, c.m) + rect(240, 440, 120, 40, 8, "#9ca3af") +
    text(300, 300, c.brand, 26, "#ffffff") + text(300, 340, "XL", 30, c.m),

  // ---------- Ev
  plates: (c) =>
    ell(300, 420, 220, 70, c.dd, `opacity="0.4"`) +
    [0, 1, 2].map((i) => ell(300, 400 - i * 30, 210, 66, "#ffffff", `stroke="${c.m}" stroke-width="8"`)).join("") +
    ell(300, 340, 120, 36, "none", `stroke="${c.l}" stroke-width="4"`) +
    path("M380 160 C380 120 480 120 480 160 L470 250 L390 250 Z", "#ffffff", `stroke="${c.m}" stroke-width="6"`),
  pot: (c) =>
    ell(300, 210, 170, 36, c.d) + path("M130 210 L470 210 L450 470 C450 490 430 500 410 500 L190 500 C170 500 150 490 150 470 Z", "url(#m)") +
    rect(80, 250, 60, 24, 10, "#1f2937") + rect(460, 250, 60, 24, 10, "#1f2937") +
    ell(300, 190, 160, 30, "#d1d5db", `opacity="0.85"`) + rect(280, 150, 40, 26, 10, "#1f2937"),
  bedding: (c) =>
    [0, 1, 2].map((i) => rect(130, 380 - i * 90, 340, 100, 22, i === 1 ? c.a : "url(#m)") + line(`M150 ${415 - i * 90} L450 ${415 - i * 90}`, c.l, 3, `opacity="0.6" stroke-dasharray="8 8"`)).join("") +
    rect(150, 150, 300, 60, 20, "#ffffff", `opacity="0.85"`),
  towels: (c) =>
    [0, 1, 2].map((i) => rect(150 + i * 10, 380 - i * 100, 300, 110, 28, i % 2 ? c.l : "url(#m)") + rect(150 + i * 10, 450 - i * 100, 300, 16, 4, c.d, `opacity="0.4"`)).join(""),
  rug: (c) =>
    `<g transform="matrix(1 0 -0.4 0.55 120 180)">` + rect(80, 0, 440, 480, 10, "url(#m)") + rect(110, 30, 380, 420, 6, "none", `stroke="${c.a}" stroke-width="14"`) +
    path("M300 90 L420 240 L300 390 L180 240 Z", c.a, `opacity="0.85"`) + path("M300 160 L360 240 L300 320 L240 240 Z", c.l) + `</g>`,
  desk: (c) =>
    rect(80, 220, 440, 34, 6, "url(#m)") + rect(100, 254, 20, 250, 4, "#374151") + rect(480, 254, 20, 250, 4, "#374151") +
    rect(330, 254, 140, 120, 6, c.d) + rect(380, 300, 40, 8, 4, c.l) +
    rect(160, 130, 120, 90, 6, "#111827") + rect(200, 210, 40, 12, 2, "#374151"),
  lamp: (c) =>
    rect(220, 480, 160, 26, 13, c.dd) + line("M300 480 L240 300 L360 170", c.d, 14) +
    path("M330 120 L460 170 L410 260 L300 200 Z", "url(#m)") + ell(415, 255, 40, 14, "#fde68a", `opacity="0.9"`) +
    path("M400 260 L360 420 L520 420 Z", "#fde68a", `opacity="0.25"`),
  chair: (c) =>
    rect(200, 100, 200, 210, 20, "url(#m)") + rect(180, 300, 240, 40, 10, c.d) +
    line("M200 340 L180 520 M400 340 L420 520 M240 340 L250 500 M360 340 L350 500", "#374151", 12),
  officechair: (c) =>
    rect(200, 80, 200, 240, 60, "url(#m)") + rect(180, 320, 240, 50, 20, c.d) + rect(150, 280, 40, 80, 14, "#1f2937") + rect(410, 280, 40, 80, 14, "#1f2937") +
    rect(290, 370, 20, 90, 4, "#6b7280") + line("M300 460 L170 500 M300 460 L430 500 M300 460 L300 520 M300 460 L220 520 M300 460 L380 520", "#1f2937", 12) +
    [170, 430, 220, 380, 300].map((x, i) => circ(x, i < 2 ? 510 : 528, 12, "#111827")).join(""),

  // ---------- Bahçe
  shears: (c) =>
    path("M300 300 L520 100 L540 130 L320 320 Z", "#d1d5db") + path("M300 300 L520 140 L530 170 L310 320 Z", "#9ca3af") +
    rect(170, 330, 160, 40, 18, c.m, `transform="rotate(35 250 350)"`) + rect(220, 380, 160, 40, 18, c.m, `transform="rotate(65 300 400)"`) +
    circ(300, 310, 14, "#374151"),
  hose: (c) =>
    [150, 120, 90].map((r) => ell(300, 330, r, r * 0.9, "none", `stroke="${c.m}" stroke-width="28"`)).join("") +
    ell(300, 330, 150, 135, "none", `stroke="${c.l}" stroke-width="6" opacity="0.5"`) +
    line("M430 400 C500 450 520 500 470 540", c.m, 28) + rect(440, 520, 70, 40, 10, c.a),
  mower: (c) =>
    line("M260 330 L140 120 L220 110", "#374151", 14) + rect(220, 300, 300, 140, 40, "url(#m)") + rect(250, 270, 140, 60, 20, c.d) +
    circ(260, 450, 46, "#111827") + circ(470, 450, 46, "#111827") + circ(260, 450, 18, "#9ca3af") + circ(470, 450, 18, "#9ca3af") +
    text(380, 390, c.brand, 22, c.on),
  solarlamp: () =>
    rect(292, 300, 16, 220, 4, "#374151") + rect(230, 160, 140, 150, 16, "#fde68a", `opacity="0.85"`) +
    rect(220, 140, 160, 30, 6, "#1f2937") + rect(230, 120, 140, 26, 4, "url(#scr)") + rect(220, 300, 160, 20, 6, "#1f2937") +
    circ(300, 235, 80, "#fde68a", `opacity="0.25"`),
  bin: (c) =>
    path("M170 170 L430 170 L400 510 L200 510 Z", "url(#m)") + rect(150, 140, 300, 40, 10, c.d) + rect(260, 110, 80, 40, 14, c.d) +
    [0, 1, 2].map((i) => line(`M${240 + i * 60} 220 L${245 + i * 55} 470`, c.dd, 6, `opacity="0.5"`)).join(""),
  gloves: (c) =>
    `<g transform="rotate(-12 260 300)">${glove(c, 260)}</g><g transform="rotate(12 360 300)">${glove(c, 360)}</g>`,
  planters: (c) =>
    [[180, 300, 70], [320, 340, 90], [450, 260, 60]].map(([x, y, r]) =>
      ell(x, y - r * 0.6, r * 0.5, r * 0.9, "#22c55e") + ell(x - r * 0.4, y - r * 0.5, r * 0.3, r * 0.7, "#16a34a", `transform="rotate(-25 ${x} ${y})"`) +
      path(`M${x - r} ${y} L${x + r} ${y} L${x + r * 0.75} ${y + r * 1.6} L${x - r * 0.75} ${y + r * 1.6} Z`, "url(#m)") + rect(x - r - 6, y - 8, r * 2 + 12, 24, 6, c.d)).join(""),

  // ---------- Petshop
  collar: (c) =>
    ell(300, 300, 190, 150, "none", `stroke="${c.m}" stroke-width="40"`) + ell(300, 300, 190, 150, "none", `stroke="${c.l}" stroke-width="6" stroke-dasharray="12 14"`) +
    rect(440, 270, 60, 60, 8, "#d1d5db") + circ(300, 470, 34, "#d4a017") + text(300, 478, "♥", 26, "#ffffff"),
  scratcher: (c) =>
    rect(140, 470, 320, 40, 10, "url(#m)") + rect(270, 180, 60, 290, 4, "#d6b98c") +
    Array.from({ length: 14 }, (_, i) => line(`M270 ${190 + i * 20} L330 ${200 + i * 20}`, "#b08d57", 3)).join("") +
    rect(200, 140, 200, 50, 12, "url(#m)") + circ(380, 250, 20, c.a) + line("M380 190 L380 230", "#9ca3af", 3),
  bowl: (c) =>
    ell(300, 300, 190, 50, c.d) + path("M110 300 C120 420 180 470 300 470 C420 470 480 420 490 300 Z", "url(#m)") +
    ell(300, 300, 150, 36, "#a16207") + Array.from({ length: 14 }, (_, i) => circ(190 + (i % 7) * 36, 292 + Math.floor(i / 7) * 16, 11, "#854d0e")).join(""),
  balls: (c) =>
    circ(220, 360, 90, "url(#m)") + circ(390, 380, 70, c.a) + circ(310, 230, 60, c.l) +
    line("M140 330 Q220 400 300 330", "#ffffff", 8, `opacity="0.8"`) + line("M330 360 Q390 420 450 360", "#ffffff", 7, `opacity="0.8"`),
  lintroller: () =>
    rect(180, 170, 240, 130, 30, "#f3f4f6", `stroke="#d1d5db" stroke-width="4"`) + line("M300 300 L300 380", "#6b7280", 12) +
    rect(270, 370, 60, 160, 24, "url(#m)") + rect(195, 185, 210, 100, 24, "none", `stroke="#e5e7eb" stroke-width="3" stroke-dasharray="10 8"`),

  // ---------- Müzik
  guitar: (c) => guitar(c, 1),
  ukulele: (c) => guitar(c, 0.72),
  keyboard: (c) =>
    rect(60, 200, 480, 200, 18, "url(#m)") + rect(80, 220, 440, 50, 8, c.dd) + circ(120, 245, 12, c.a) + rect(380, 235, 120, 20, 4, "url(#scr)") +
    rect(80, 285, 440, 100, 4, "#ffffff") + Array.from({ length: 21 }, (_, i) => line(`M${80 + i * 21} 285 L${80 + i * 21} 385`, "#d1d5db", 2)).join("") +
    Array.from({ length: 21 }, (_, i) => ([1, 2, 4, 5, 6].includes(i % 7) ? rect(74 + i * 21 + 6, 285, 12, 60, 2, "#111827") : "")).join(""),
  drums: (c) =>
    ell(300, 400, 120, 120, "url(#m)") + ell(300, 400, 90, 90, "#f3f4f6") + text(300, 410, c.brand, 22, c.d) +
    ell(160, 290, 80, 26, "#f3f4f6", `stroke="${c.d}" stroke-width="6"`) + rect(80, 290, 160, 50, 4, "url(#m)") +
    ell(440, 290, 80, 26, "#f3f4f6", `stroke="${c.d}" stroke-width="6"`) + rect(360, 290, 160, 50, 4, "url(#m)") +
    ell(300, 150, 110, 18, "#d4a017") + line("M300 160 L300 280", "#6b7280", 6),
  mic: () =>
    rect(230, 80, 140, 220, 70, "#d1d5db") + Array.from({ length: 30 }, (_, i) => circ(250 + (i % 5) * 25, 120 + Math.floor(i / 5) * 28, 5, "#9ca3af")).join("") +
    rect(220, 250, 160, 30, 8, "url(#m)") + rect(285, 280, 30, 160, 8, "#374151") + ell(300, 470, 110, 26, "#1f2937"),
  metronome: (c) =>
    path("M230 120 L370 120 L440 500 L160 500 Z", "url(#m)") + path("M250 180 L350 180 L390 440 L210 440 Z", "#fef3c7") +
    line("M300 420 L350 190", "#1f2937", 6) + rect(330, 260, 34, 22, 4, c.a, `transform="rotate(14 347 271)"`) +
    Array.from({ length: 9 }, (_, i) => line(`M${255 + i * 11} 400 L${255 + i * 11} 410`, "#9ca3af", 2)).join(""),
  amp: (c) =>
    rect(130, 150, 340, 330, 18, "#1f2937") + rect(130, 150, 340, 70, 18, c.m) +
    [0, 1, 2, 3, 4].map((i) => circ(180 + i * 50, 185, 12, "#111827")).join("") +
    rect(155, 240, 290, 220, 8, "#374151") + Array.from({ length: 54 }, (_, i) => line(`M${165 + (i % 9) * 32} ${250 + Math.floor(i / 9) * 35} l20 20`, "#4b5563", 3)).join("") +
    text(300, 210, c.brand, 22, c.on),

  // ---------- Ofis
  printer: (c) =>
    rect(150, 120, 300, 80, 6, "#ffffff", `stroke="#e5e7eb" stroke-width="4"`) + rect(90, 190, 420, 200, 24, "url(#m)") +
    rect(140, 380, 320, 80, 8, c.d) + rect(170, 400, 260, 80, 4, "#ffffff", `stroke="#e5e7eb" stroke-width="3"`) +
    rect(400, 220, 80, 40, 6, "url(#scr)") + circ(380, 240, 8, "#22c55e") + text(200, 250, c.brand, 24, c.on),
  laminator: (c) =>
    rect(110, 250, 380, 130, 40, "url(#m)") + rect(130, 260, 340, 16, 8, "#111827") + circ(430, 330, 10, "#22c55e") +
    rect(200, 150, 200, 120, 6, "#ffffff", `stroke="#e5e7eb" stroke-width="4" transform="rotate(-6 300 210)"`) + text(250, 340, c.brand, 22, c.on),
  stapler: (c) =>
    path("M110 400 L490 400 L490 440 L110 440 Z", "#374151") + path("M120 390 C120 320 200 300 300 300 L490 330 L490 395 L120 395 Z", "url(#m)") +
    rect(440, 330, 50, 60, 10, c.d) + text(260, 370, c.brand, 22, c.on),
  notebook: (c) =>
    rect(190, 110, 260, 380, 14, c.dd) + rect(170, 100, 260, 380, 14, "url(#m)") +
    Array.from({ length: 13 }, (_, i) => circ(170, 130 + i * 27, 8, "#e5e7eb", `stroke="#9ca3af" stroke-width="3"`)).join("") +
    label(c, 310, 180, 180),
  organizer: (c) =>
    rect(150, 260, 140, 240, 14, "url(#m)") + rect(310, 340, 150, 160, 14, c.d) +
    line("M190 260 L170 110 M220 260 L230 120 M250 260 L280 130", c.a, 10) + line("M200 260 L200 150", "#111827", 8) +
    rect(340, 280, 90, 70, 6, "#fde68a"),

  // ---------- Yapı market
  drill: (c) =>
    rect(150, 180, 290, 110, 40, "url(#m)") + rect(430, 215, 70, 40, 8, "#374151") + rect(500, 228, 70, 14, 4, "#9ca3af") +
    path("M240 280 L330 280 L320 420 L250 420 Z", c.d) + rect(200, 410, 170, 90, 16, "#1f2937") + rect(215, 425, 140, 20, 4, c.m) +
    text(300, 250, c.brand, 26, c.on),
  screwdrivers: (c) =>
    rect(110, 160, 380, 320, 24, "#1f2937") + rect(130, 180, 340, 280, 14, "#374151") +
    Array.from({ length: 8 }, (_, i) => rect(150 + i * 40, 200, 26, 110, 10, i % 2 ? c.m : c.a) + rect(159 + i * 40, 310, 8, 120, 3, "#d1d5db")).join("") +
    text(300, 470, c.brand, 18, "#ffffff"),
  paintroller: (c) =>
    rect(150, 120, 300, 110, 50, "url(#m)") + rect(150, 120, 300, 110, 50, "none", `stroke="${c.d}" stroke-width="4" stroke-dasharray="4 10"`) +
    line("M450 175 L490 175 L490 280 L300 300 L300 340", "#9ca3af", 12) + rect(280, 330, 40, 190, 18, "#1f2937"),
  level: () =>
    `<g transform="rotate(-15 300 300)">` + rect(60, 250, 480, 100, 14, "url(#m)") +
    [150, 300, 450].map((x) => rect(x - 40, 275, 80, 50, 12, "#ecfccb", `stroke="#4d7c0f" stroke-width="3"`) + ell(x + 6, 300, 14, 10, "#a3e635")).join("") + `</g>`,
  reel: (c) =>
    circ(300, 300, 190, "#374151") + circ(300, 300, 160, "url(#m)") + Array.from({ length: 6 }, (_, i) => circ(300, 300, 150 - i * 16, "none", `stroke="${c.d}" stroke-width="4"`)).join("") +
    circ(300, 300, 50, "#1f2937") + circ(300, 300, 20, "#9ca3af") + line("M460 380 C520 420 520 500 440 520", c.m, 16),
  bulb: (c) =>
    circ(300, 230, 130, "#fef9c3") + circ(300, 230, 130, "none", `stroke="#e5e7eb" stroke-width="6"`) + circ(300, 230, 170, "#fde68a", `opacity="0.25"`) +
    path("M250 340 L350 340 L340 380 L260 380 Z", "#e5e7eb") + Array.from({ length: 4 }, (_, i) => rect(258, 380 + i * 24, 84, 18, 6, "#9ca3af")).join("") +
    path("M275 480 L325 480 L300 510 Z", "#4b5563") + text(300, 245, `${c.brand}`, 20, c.d),
  caulkgun: () =>
    rect(150, 210, 300, 90, 16, "url(#m)") + rect(450, 240, 90, 30, 6, "#9ca3af") + path("M540 245 L580 255 L540 265 Z", "#9ca3af") +
    line("M60 255 L150 255", "#9ca3af", 10) + path("M200 300 L270 300 L250 460 L210 460 Z", "#1f2937") + path("M280 300 L320 300 L330 430 Z", "#374151"),

  // ---------- Oto
  wiper: (c) =>
    `<g transform="rotate(-25 300 300)">` + rect(60, 280, 480, 20, 6, "#1f2937") + rect(80, 300, 440, 12, 4, "#4b5563") +
    line("M300 280 L300 200 L470 120", "#374151", 12) + `</g>` + label(c, 300, 420, 200, { fill: c.m, ink: c.on }),
  seatcover: (c) =>
    rect(200, 80, 200, 70, 30, "url(#m)") + path("M180 160 L420 160 L440 380 L160 380 Z", "url(#m)") +
    path("M150 380 L450 380 L470 500 L130 500 Z", c.d) + line("M300 170 L300 370", c.a, 8) + line("M240 170 L230 370 M360 170 L370 370", c.dd, 3, `stroke-dasharray="6 6"`),
  jumpstarter: (c) =>
    rect(160, 170, 280, 300, 30, "url(#m)") + rect(200, 210, 200, 80, 10, "url(#scr)") + text(300, 265, "12V", 34, "#ffffff") +
    line("M200 470 C150 540 100 500 120 440", "#ef4444", 12) + line("M400 470 C450 540 500 500 480 440", "#111827", 12) +
    rect(95, 420, 50, 34, 8, "#ef4444") + rect(455, 420, 50, 34, 8, "#111827") + text(300, 380, c.brand, 22, c.on),

  // ---------- Spor
  yogamat: (c) =>
    rect(110, 260, 380, 150, 75, "url(#m)") + ell(110, 335, 40, 75, c.d) + ell(110, 335, 26, 52, c.l) + ell(110, 335, 12, 26, c.d) +
    rect(250, 250, 30, 170, 6, c.a) + rect(380, 250, 30, 170, 6, c.a),
  dumbbell: (c) =>
    [0, 1].map((k) => {
      const y = 230 + k * 140;
      return rect(170, y + 24, 260, 22, 10, "#9ca3af") + rect(100, y, 80, 70, 14, "url(#m)") + rect(420, y, 80, 70, 14, "url(#m)") +
        rect(140, y - 10, 40, 90, 10, c.d) + rect(420, y - 10, 40, 90, 10, c.d);
    }).join(""),
  treadmill: (c) =>
    path("M80 440 L440 380 L520 420 L160 490 Z", "#1f2937") + path("M100 440 L440 384 L500 414 L160 474 Z", "#374151") +
    line("M430 385 L400 160", c.m, 18) + rect(330, 120, 140, 60, 12, "url(#m)") + rect(350, 132, 80, 32, 4, "url(#scr)"),
  football: () =>
    circ(300, 300, 180, "#ffffff", `stroke="#d1d5db" stroke-width="4"`) + path("M300 220 L370 270 L345 350 L255 350 L230 270 Z", "#111827") +
    [[300, 130], [455, 245], [400, 430], [200, 430], [145, 245]].map(([x, y]) => circ(x, y, 34, "#111827")).join("") +
    line("M300 220 L300 160 M370 270 L430 250 M345 350 L380 400 M255 350 L220 400 M230 270 L170 250", "#6b7280", 3),
  thermos: (c) =>
    rect(240, 80, 120, 80, 18, "#1f2937") + rect(225, 150, 150, 370, 50, "url(#m)") + rect(240, 170, 14, 320, 7, "#ffffff", `opacity="0.3"`) +
    text(300, 340, c.brand, 20, c.on, `transform="rotate(-90 300 340)"`),
  sportbag: (c) =>
    path("M180 250 C180 140 420 140 420 250", "none", `stroke="${c.d}" stroke-width="20"`) + rect(90, 230, 420, 230, 90, "url(#m)") +
    line("M140 260 L460 260", c.l, 6, `stroke-dasharray="14 10"`) + rect(250, 330, 100, 60, 10, c.a) + text(300, 370, c.brand, 18, "#ffffff"),
  bands: (c) =>
    [c.m, c.a, c.d, c.l].map((col, i) => ell(220 + (i % 2) * 160, 230 + Math.floor(i / 2) * 150, 110, 60, "none", `stroke="${col}" stroke-width="26" transform="rotate(${i * 12 - 18} ${220 + (i % 2) * 160} ${230 + Math.floor(i / 2) * 150})"`)).join(""),
  helmet: (c) =>
    path("M110 360 C110 160 490 160 490 360 Z", "url(#m)") + path("M110 360 L490 360 L470 390 L130 390 Z", c.dd) +
    [0, 1, 2, 3].map((i) => path(`M${200 + i * 60} 210 L${215 + i * 60} 330 L${245 + i * 60} 330 L${235 + i * 60} 200 Z`, "#111827", `opacity="0.7"`)).join("") +
    line("M160 390 Q300 520 440 390", "#1f2937", 8),

  // ---------- Anne & bebek
  stroller: (c) =>
    path("M150 150 C150 300 250 320 420 320 L420 200 C340 200 300 170 300 150 Z", "url(#m)") + path("M150 150 C200 90 300 90 300 150 Z", c.d) +
    rect(150, 300, 300, 60, 20, c.d) + line("M200 360 L170 460 M400 360 L430 460", "#374151", 10) + line("M420 300 L500 150", "#374151", 10) +
    circ(170, 470, 40, "#1f2937") + circ(430, 470, 40, "#1f2937") + circ(170, 470, 14, "#9ca3af") + circ(430, 470, 14, "#9ca3af"),
  pacifier: (c) =>
    ell(300, 300, 160, 120, "url(#m)", `opacity="0.92"`) + ell(300, 360, 70, 90, "#fde68a", `opacity="0.75"`) +
    circ(300, 220, 80, "none", `stroke="${c.d}" stroke-width="22"`) + circ(300, 300, 30, c.l),
  babybottle: (c) =>
    path("M270 80 C270 50 330 50 330 80 L340 150 L260 150 Z", "#fcd34d", `opacity="0.85"`) + rect(240, 140, 120, 50, 12, "url(#m)") +
    rect(230, 185, 140, 320, 40, "#ffffff", `stroke="#e5e7eb" stroke-width="4"`) + rect(240, 320, 120, 175, 32, "#fef9c3") +
    Array.from({ length: 6 }, (_, i) => line(`M330 ${230 + i * 40} L355 ${230 + i * 40}`, c.m, 3)).join(""),
  pillow: (c) =>
    path("M300 470 C150 470 90 380 90 300 C90 190 180 140 230 150 C250 230 350 230 370 150 C420 140 510 190 510 300 C510 380 450 470 300 470 Z", "url(#m)") +
    Array.from({ length: 10 }, (_, i) => circ(160 + (i % 5) * 70, 330 + Math.floor(i / 5) * 60, 10, c.l, `opacity="0.7"`)).join(""),
  playmat: (c) =>
    `<g transform="matrix(1 0 -0.4 0.55 120 200)">` + rect(60, 0, 480, 480, 30, "url(#m)") +
    Array.from({ length: 16 }, (_, i) => rect(80 + (i % 4) * 112, 20 + Math.floor(i / 4) * 112, 100, 100, 16, [c.a, c.l, c.d, "#fde68a"][(i + Math.floor(i / 4)) % 4], `opacity="0.85"`)).join("") + `</g>` +
    path("M150 260 Q300 60 450 260", "none", `stroke="${c.d}" stroke-width="12"`) + circ(300, 180, 22, c.a),

  // ---------- Oyuncak
  bricks: (c) =>
    D.box(c) + [0, 1, 2].map((i) => rect(330 + i * 50, 420, 46, 28, 4, ["#ef4444", "#facc15", "#3b82f6"][i]) + circ(343 + i * 50, 416, 7, ["#ef4444", "#facc15", "#3b82f6"][i]) + circ(363 + i * 50, 416, 7, ["#ef4444", "#facc15", "#3b82f6"][i])).join(""),
  blocks: (c) =>
    [[170, 380, "#ef4444", "A"], [300, 380, "#3b82f6", "B"], [430, 380, "#22c55e", "C"], [235, 260, "#facc15", "1"], [365, 260, c.m, "2"], [300, 140, "#a855f7", "★"]]
      .map(([x, y, col, ch]) => rect(Number(x) - 60, Number(y) - 60, 120, 120, 12, String(col)) + rect(Number(x) - 48, Number(y) - 48, 96, 96, 8, "#ffffff", `opacity="0.2"`) + text(Number(x), Number(y) + 22, String(ch), 60, "#ffffff")).join(""),
  rccar: (c) =>
    path("M90 380 L120 290 L220 270 L270 210 L400 210 L460 280 L520 300 L520 380 Z", "url(#m)") + path("M280 225 L390 225 L430 280 L250 280 Z", "url(#scr)") +
    circ(180, 390, 56, "#111827") + circ(430, 390, 56, "#111827") + circ(180, 390, 22, "#9ca3af") + circ(430, 390, 22, "#9ca3af") +
    line("M470 220 L520 110", "#374151", 5) + circ(520, 105, 8, "#ef4444") + text(330, 350, c.brand, 22, c.on),
  robot: (c) =>
    rect(200, 120, 200, 150, 30, "url(#m)") + circ(255, 190, 26, "#ffffff") + circ(345, 190, 26, "#ffffff") + circ(255, 190, 12, "#111827") + circ(345, 190, 12, "#111827") +
    line("M300 120 L300 80", "#374151", 6) + circ(300, 75, 12, c.a) + rect(220, 280, 160, 160, 20, c.d) + rect(250, 310, 100, 50, 8, "url(#scr)") +
    rect(150, 290, 50, 120, 20, "url(#m)") + rect(400, 290, 50, 120, 20, "url(#m)") + rect(230, 440, 50, 80, 12, "#374151") + rect(320, 440, 50, 80, 12, "#374151"),
  teddy: (c) =>
    circ(210, 140, 50, c.d) + circ(390, 140, 50, c.d) + circ(300, 330, 150, "url(#m)") + circ(300, 200, 110, "url(#m)") +
    circ(210, 140, 26, c.l) + circ(390, 140, 26, c.l) + ell(300, 240, 50, 36, c.l) + circ(260, 185, 12, "#111827") + circ(340, 185, 12, "#111827") + ell(300, 228, 16, 12, "#111827") +
    ell(300, 360, 80, 90, c.l) + circ(170, 460, 50, c.d) + circ(430, 460, 50, c.d) + path("M260 300 L300 320 L340 300 L300 280 Z", c.a),
  crib: (c) =>
    rect(110, 160, 30, 360, 8, "url(#m)") + rect(460, 160, 30, 360, 8, "url(#m)") + rect(110, 200, 380, 22, 6, c.d) + rect(110, 400, 380, 26, 6, c.d) +
    Array.from({ length: 11 }, (_, i) => rect(150 + i * 29, 222, 12, 178, 4, c.l)).join("") + rect(140, 370, 320, 30, 8, "#ffffff"),
  cards: (c) =>
    [-18, -6, 6, 18].map((r, i) => rect(200, 140, 200, 290, 18, i === 3 ? "#ffffff" : "url(#m)", `stroke="#e5e7eb" stroke-width="4" transform="rotate(${r} 300 450)"`)).join("") +
    `<g transform="rotate(18 300 450)">${text(300, 290, "♥", 90, c.a)}${text(240, 190, "A", 34, c.a)}</g>`,
  puzzle: (c) =>
    D.box(c) + path("M380 430 l40 0 c0 -20 30 -20 30 0 l40 0 l0 40 c-20 0 -20 30 0 30 l0 40 l-110 0 Z", "#facc15", `stroke="#ca8a04" stroke-width="3"`),
};

function shoe(c: C, style: "sneaker" | "runner" | "oxford") {
  const sole = style === "oxford" ? "#3f2a1d" : "#f9fafb";
  const upper =
    style === "oxford"
      ? "M90 400 C90 340 160 320 230 300 L330 250 C370 240 400 260 420 300 C470 320 520 340 520 380 L520 410 L90 410 Z"
      : "M90 400 C90 330 140 300 200 290 L290 210 C330 200 360 220 380 250 C430 300 510 320 520 370 L520 410 L90 410 Z";
  let s = path(upper, "url(#m)") + rect(80, 400, 450, 40, 18, sole, `stroke="#e5e7eb" stroke-width="3"`);
  if (style !== "oxford") s += path("M300 270 C330 320 420 330 470 340", "none", `stroke="${c.a}" stroke-width="18" stroke-linecap="round"`);
  s += [0, 1, 2, 3].map((i) => line(`M${250 + i * 22} ${style === "oxford" ? 285 - i * 8 : 250 + i * 12} l26 14`, style === "oxford" ? "#1f2937" : "#ffffff", 5)).join("");
  if (style === "runner") s += rect(80, 425, 450, 15, 7, c.a);
  if (style === "oxford") s += line("M140 360 C200 350 260 330 300 300", c.l, 3, `opacity="0.6"`);
  return s;
}

function glove(c: C, x: number) {
  return (
    rect(x - 60, 330, 120, 190, 20, c.d) +
    path(`M${x - 70} 340 L${x - 70} 200 C${x - 70} 180 ${x - 40} 180 ${x - 40} 200 L${x - 40} 150 C${x - 40} 130 ${x - 10} 130 ${x - 10} 150 L${x - 10} 140 C${x - 10} 120 ${x + 20} 120 ${x + 20} 140 L${x + 20} 160 C${x + 20} 140 ${x + 50} 140 ${x + 50} 160 L${x + 50} 260 L${x + 90} 230 C${x + 110} 220 ${x + 120} 250 ${x + 100} 270 L${x + 60} 340 Z`, "url(#m)")
  );
}

function guitar(c: C, k: number) {
  return (
    `<g transform="rotate(-30 300 300) translate(${300 - 300 * k} ${300 - 300 * k}) scale(${k})">` +
    rect(280, 0, 40, 260, 6, "#3f2a1d") + rect(270, -40, 60, 60, 10, "#1f2937") +
    circ(300, 380, 130, "url(#m)") + circ(300, 260, 95, "url(#m)") + circ(300, 330, 38, "#1f2937") +
    rect(250, 430, 100, 18, 4, "#3f2a1d") +
    Array.from({ length: 4 }, (_, i) => line(`M${288 + i * 8} 0 L${288 + i * 8} 440`, "#e5e7eb", 1.5)).join("") +
    `</g>`
  );
}

// ---------------------------------------------------------------- birleştirme

function palette(spec: ArtSpec): C {
  const m = spec.color;
  return {
    m,
    d: shade(m, -0.22),
    dd: shade(m, -0.45),
    l: shade(m, 0.45),
    a: spec.accent,
    ad: shade(spec.accent, -0.3),
    on: onColor(m),
    onA: onColor(spec.accent),
    brand: spec.brand,
    label: spec.label,
    sub: spec.sub ?? "",
  };
}

function defs(c: C, bg: string) {
  return `<defs>
<linearGradient id="m" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${shade(c.m, 0.18)}"/><stop offset="1" stop-color="${shade(c.m, -0.12)}"/></linearGradient>
<linearGradient id="scr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c.a, -0.1)}"/><stop offset="1" stop-color="#1e1b4b"/></linearGradient>
<radialGradient id="lens"><stop offset="0" stop-color="#60a5fa"/><stop offset="0.6" stop-color="#1e3a8a"/><stop offset="1" stop-color="#0b1020"/></radialGradient>
<radialGradient id="bg" cx="0.5" cy="0.42" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${bg}"/></radialGradient>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#0f172a" flood-opacity="0.16"/></filter>
</defs>`;
}

/**
 * view 0: stüdyo çekimi · 1: yakın plan · 2: renkli fon + marka · 3: ambalaj/etiket kartı
 */
export function productSvg(spec: ArtSpec, view = 0): string {
  const c = palette(spec);
  const draw = D[spec.art](c);
  const bg = view === 2 ? shade(spec.bg, -0.08) : spec.bg;
  let body: string;
  if (view === 1) {
    body = `<rect width="600" height="600" fill="url(#bg)"/><g filter="url(#sh)" transform="translate(-150 -120) scale(1.5)">${draw}</g>`;
  } else if (view === 2) {
    body =
      `<rect width="600" height="600" fill="${bg}"/>` +
      circ(470, 120, 160, "#ffffff", `opacity="0.28"`) + circ(90, 520, 120, "#ffffff", `opacity="0.2"`) +
      `<g filter="url(#sh)" transform="translate(60 40) scale(0.8)">${draw}</g>` +
      `<text x="40" y="560" font-size="26" font-weight="800" fill="${onColor(bg)}" ${FONT} opacity="0.85">${xml(spec.brand)}</text>`;
  } else if (view === 3) {
    body =
      `<rect width="600" height="600" fill="#ffffff"/>` +
      rect(30, 30, 540, 540, 28, spec.bg) +
      `<g transform="translate(300 290) scale(0.45)" filter="url(#sh)">${draw}</g>` +
      `<text x="70" y="130" font-size="${spec.brand.length > 14 ? 32 : 40}" font-weight="800" fill="#111827" ${FONT}>${xml(spec.brand)}</text>` +
      wrap(spec.label, 24).map((l, i) => `<text x="70" y="${180 + i * 34}" font-size="28" font-weight="600" fill="#374151" ${FONT}>${xml(l)}</text>`).join("") +
      [["✓", "Orijinal ürün"], ["✓", "Faturalı satış"], ["✓", "2 yıl garanti*"]]
        .map(([i, t], k) => `<text x="70" y="${400 + k * 46}" font-size="24" font-weight="600" fill="#15803d" ${FONT}>${i} <tspan fill="#374151">${t}</tspan></text>`)
        .join("");
  } else {
    body = `<rect width="600" height="600" fill="url(#bg)"/>${ell(300, 535, 200, 22, "#0f172a", `opacity="0.08"`)}<g filter="url(#sh)">${draw}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">${defs(c, bg)}${body}</svg>`;
}

/** Kampanya / kategori afişi: birkaç ürün çizimi yan yana, geniş fon. */
export function bannerSvg(items: ArtSpec[], bg: string, w = 1200, h = 500): string {
  const c0 = palette(items[0]);
  // Ürünler sağdaki %55'lik alana sığdırılır; soldaki metin alanı boş kalır.
  const step = (w * 0.55) / 3;
  const scale = Math.min((h / 600) * 0.9, (step / (600 * 0.72)) * 1.15);
  const parts = items.slice(0, 3).map((it, i) => {
    const c = palette(it);
    const x = w - (i + 1) * step - 20;
    const y = h - 600 * scale - 10 + (i % 2) * 30;
    // Her parçanın gradyan kimliği ayrı olmalı; aksi halde hepsi ilkinin rengini alır.
    const draw = D[it.art](c).replace(/url\(#m\)/g, `url(#m${i})`);
    return { c, g: `<g filter="url(#sh)" transform="translate(${x} ${y}) scale(${scale})">${draw}</g>`, i };
  });
  const grads = parts
    .map(({ c, i }) => `<linearGradient id="m${i}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${shade(c.m, 0.18)}"/><stop offset="1" stop-color="${shade(c.m, -0.12)}"/></linearGradient>`)
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">` +
    defs(c0, bg).replace("</defs>", `${grads}<linearGradient id="bgw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(bg, 0.25)}"/><stop offset="1" stop-color="${bg}"/></linearGradient></defs>`) +
    `<rect width="${w}" height="${h}" fill="url(#bgw)"/>` +
    circ(w * 0.78, h * 0.3, h * 0.55, "#ffffff", `opacity="0.18"`) +
    circ(w * 0.95, h * 0.95, h * 0.35, "#ffffff", `opacity="0.12"`) +
    parts.reverse().map((p) => p.g).join("") +
    `</svg>`
  );
}
