import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

// Run from this checkout. Source projects remain untouched; only inspected,
// customer-facing/sample screenshots are copied into the portfolio.
const root = path.resolve(process.cwd(), "..");
const out = path.resolve("public/images/work");
await mkdir(out, { recursive: true });
const sources = {
  "dune-hero-detail": "duneandgrills/output/main-project-landing-concepts-2026-10-26/reference-hero.jpg",
  "dune-menu": "duneandgrills/output/main-project-landing-concepts-2026-10-26/reference-menu.jpg",
  "homely-shopping": "Home Inventory/mobile app/design/user-friendly-concepts/implemented-shopping-preview.png",
  "grocery-home": "Grocery Ecommerce Site/artifacts/screenshots/release-buyer-home.jpg",
  "grocery-products": "Grocery Ecommerce Site/artifacts/screenshots/products-desktop.png",
  "grocery-bangla": "Grocery Ecommerce Site/artifacts/screenshots/language-bangla-mobile.png",
  "grocery-lists": "Grocery Ecommerce Site/artifacts/screenshots/shopping-lists.png",
  "steady-today": "Routine App/artifacts/today-modern-2026-10-24/today-demo-360.png",
  "steady-schedule": "Routine App/artifacts/classic-ui-2026-10-16/schedule-360.png",
  "steady-progress": "Routine App/artifacts/classic-ui-2026-10-16/progress-360.png",
};
for (const [name, source] of Object.entries(sources)) {
  const pipeline = sharp(path.join(root, source));
  // Frame the homepage hero itself; omit captured browser scrollbars and the
  // obsolete app-update banner in its navigation, without altering the UI.
  if (name === "dune-hero-detail") pipeline.extract({ left: 0, top: 80, width: 1250, height: 632 });
  await pipeline.resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 86 }).toFile(path.join(out, `${name}.webp`));
}

const svg = (body, width = 1600, height = 1000) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`);
const escape = (value) => value.replaceAll("&", "&amp;");
async function cover({ name, title, subtitle, label, bg, ink, accent, source, phone }) {
  const background = svg(`<rect width="1600" height="1000" fill="${bg}"/><circle cx="1450" cy="-30" r="650" fill="${accent}" opacity=".12"/><text x="90" y="100" fill="${ink}" opacity=".65" font-family="Segoe UI, sans-serif" font-size="22" letter-spacing="5">${escape(label)}</text><text x="90" y="${phone ? 380 : 210}" fill="${ink}" font-family="Georgia, serif" font-size="${phone ? 108 : 86}">${escape(title)}</text><text x="94" y="${phone ? 440 : 263}" fill="${ink}" opacity=".75" font-family="Segoe UI, sans-serif" font-size="27">${escape(subtitle)}</text><path d="M94 ${phone ? 498 : 295} h90" stroke="${accent}" stroke-width="4"/>`);
  const composites = [];
  if (phone) {
    composites.push({ input: svg(`<rect x="1012" y="91" width="414" height="856" rx="46" fill="${ink}" opacity=".12"/><rect x="995" y="70" width="414" height="856" rx="44" fill="#1c2925"/>`), left: 0, top: 0 });
    const screen = await sharp(path.join(out, `${source}.webp`)).resize(390, 828, { fit: "fill" }).composite([{ input: svg('<rect width="390" height="828" rx="32" fill="white"/>', 390, 828), blend: "dest-in" }]).png().toBuffer();
    composites.push({ input: screen, left: 1007, top: 84 });
    composites.push({ input: svg(`<text x="94" y="825" fill="${ink}" opacity=".55" font-family="Segoe UI, sans-serif" font-size="22">${name === "homely" ? "WEB + ANDROID · SAMPLE COMPONENT PREVIEW" : "ANDROID · SAMPLE TODAY PREVIEW"}</text>`), left: 0, top: 0 });
  } else {
    const frame = await sharp(path.join(out, `${source}.webp`)).resize(1416, 610, { fit: "cover", position: "top" }).png().toBuffer();
    composites.push({ input: svg('<rect x="90" y="339" width="1416" height="622" rx="12" fill="#000" opacity=".13"/><rect x="90" y="325" width="1416" height="40" rx="12" fill="#f9f7f3"/><circle cx="116" cy="345" r="5" fill="#c9b8a4"/><circle cx="136" cy="345" r="5" fill="#d4c5b4"/><circle cx="156" cy="345" r="5" fill="#ded4c7"/>'), left: 0, top: 0 });
    composites.push({ input: frame, left: 90, top: 360 });
  }
  await sharp(background).composite(composites).webp({ quality: 88 }).toFile(path.join(out, `${name}-cover.webp`));
}
await cover({ name: "dune", title: "Dune & Grills", subtitle: "From the first order to the final handover.", label: "RESTAURANT PLATFORM", bg: "#24221e", ink: "#fff4df", accent: "#db9b37", source: "dune-hero-detail", phone: false });
await cover({ name: "homely", title: "Homely", subtitle: "A little more order. A little more home.", label: "HOUSEHOLD INVENTORY", bg: "#e4ede7", ink: "#174f43", accent: "#448a72", source: "homely-shopping", phone: true });
await cover({ name: "grocery", title: "Everyday essentials.", subtitle: "A bilingual grocery storefront, built for repeat shopping.", label: "GROCERY ECOMMERCE", bg: "#f1ead8", ink: "#244c30", accent: "#e78036", source: "grocery-home", phone: false });
await cover({ name: "steady", title: "Steady", subtitle: "Small actions. A steadier everyday.", label: "ROUTINE & HABIT TRACKER", bg: "#ede9df", ink: "#244f46", accent: "#b89a63", source: "steady-today", phone: true });
console.log(`Prepared ${Object.keys(sources).length} screenshots and 4 covers in public/images/work.`);
