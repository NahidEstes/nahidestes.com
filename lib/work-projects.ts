import type { ArticleImage, ContentItem } from "@/types/content";

const image = (name: string, alt: string, caption: string, width: number, height: number): ArticleImage => ({
  url: `/images/work/${name}.webp`, alt, caption, width, height,
});

// These are authored portfolio entries, not demo records. Database records with
// the same slug take precedence, including drafts and records moved to trash.
export const workProjects: ContentItem[] = [
  {
    title: "Dune & Grills", slug: "dune-and-grills", category: "Web Development",
    excerpt: "A restaurant platform connecting the customer menu with ordering, point of sale, kitchen preparation and delivery operations.",
    content: "<p>A restaurant website is only one part of the experience. Dune &amp; Grills brings the customer-facing menu and the team's day-to-day tools into a shared ordering workflow.</p><h2>From the first order to the final handover</h2><ul><li>Menu browsing, product customisation, a persistent cart and guest checkout.</li><li>Cashier point of sale, held orders and receipt printing.</li><li>A shared kitchen queue with preparation and handover controls.</li><li>Order administration, delivery workflows and customer loyalty.</li></ul>",
    featuredImage: "/images/work/dune-cover.webp", imageAlt: "Dune & Grills restaurant website with its dark charcoal and amber visual identity",
    tags: ["Restaurant platform", "Ordering", "Operations"], technologies: ["Next.js", "React", "Node.js", "MongoDB"],
    year: 2026, order: 1, status: "published", publishedAt: "2026-10-30T09:00:00.000Z", isFeatured: true,
    seoDescription: "Dune & Grills: a restaurant platform spanning customer ordering, cashier POS, kitchen preparation and delivery workflows.",
    caseStudy: {
      role: "Product design and full-stack development across the customer website and restaurant operations interfaces.",
      problem: "Customer ordering, cashier sales, kitchen preparation and delivery each have different needs, but all depend on the same order being accurate and understandable.",
      goals: "Create a clear ordering experience for customers and give the restaurant team a consistent way to move an order from submission through preparation to handover.",
      approach: "Connect the customer website and cashier POS to a shared order engine, then present the relevant information to kitchen staff and administrators through role-specific interfaces.",
      decisions: "Keep payment collection separate from food preparation and delivery status.\nRevalidate current prices and availability when customers reorder.\nUse recoverable checkout attempts to handle interrupted submissions.",
      challenges: "Coordinating several interfaces around the same order while handling repeated requests, concurrent staff actions, cancellations and loyalty adjustments.",
      outcome: "A connected restaurant product spanning customer ordering, POS, kitchen preparation and administration. The customer interface carries a consistent charcoal and amber identity through the ordering experience. Online payment remains dependent on provider configuration.",
      lessons: "A restaurant product needs clear state transitions and recovery paths as much as a distinctive visual identity. Staff permissions and payment state are part of the core experience.",
    },
    gallery: [
      image("dune-hero-detail", "Dune & Grills homepage hero with fire-grilled food and an Order Now button", "Customer website hero detail: the restaurant's charcoal and amber identity and ordering entry point. Cropped interface snapshot.", 1250, 632),
      image("dune-menu", "Dune & Grills menu showing a burger card with customisation and pricing", "Customer menu snapshot: product information, pricing and the customisation entry point.", 1265, 712),
    ],
  },
  {
    title: "Homely", slug: "homely", category: "Web & Mobile",
    excerpt: "A private household inventory product with a web app and an Android companion for shared items, shopping and purchase records.",
    content: "<p>Homely is built around a familiar household question: what do we have, what have we used, and what do we need to buy?</p><h2>A shared picture of home</h2><ul><li>Household item entry, filtering, restocking and use flows.</li><li>A shared shopping list with quick add and purchase actions.</li><li>Purchase details, spending views and Buy again workflows.</li><li>A web app and Android companion connected to the same household data.</li></ul>",
    featuredImage: "/images/work/homely-cover.webp", imageAlt: "Homely shopping list interface displayed in a phone frame on a soft green background",
    tags: ["Household inventory", "Shared shopping", "Android"], technologies: ["React", "TypeScript", "React Native", "Expo", "Cloudflare Workers", "D1"],
    year: 2026, order: 2, status: "published", publishedAt: "2026-10-30T09:00:00.000Z", isFeatured: true,
    seoDescription: "Homely: a private household inventory web app and Android companion for shared shopping, items and purchase records.",
    caseStudy: {
      role: "Product design and development of the household web app and its Android companion.",
      problem: "Household items, shopping needs and purchase records are easily split across separate lists. Keeping those lists current becomes harder when more than one person uses them.",
      goals: "Make everyday inventory and shopping actions easy to understand, with a shared household view that works on both the web and an Android phone.",
      approach: "Organise the product around items, shopping and spending. Connect both clients to an authenticated Cloudflare Workers API backed by D1, with data scoped to the active household.",
      decisions: "Use invite-only access and household-scoped data so shared records stay within the household.\nConnect the web and Android clients to the same backend rather than keeping disconnected copies of household records.\nKeep common actions such as quick add, restock and Buy again close to the relevant item.",
      challenges: "Keeping the web and mobile experiences consistent while respecting platform differences, authenticated access and household data boundaries.",
      outcome: "A private household web app and Android companion that share inventory, shopping and purchase records. Portfolio images use an implemented shopping component preview with sample data; access to the household app is invite-only.",
      lessons: "Useful household software depends on small, repeatable actions. Clear item states and quick shopping updates matter more than adding extra steps to everyday tasks.",
    },
    gallery: [image("homely-shopping", "Homely sample shopping list with eggs, milk and rice, a quick-add field and To buy and Bought tabs", "Implemented shopping component preview with sample data. This is a local preview, not the private household account.", 344, 800)],
  },
  {
    title: "Grocery Ecommerce", slug: "grocery-ecommerce", category: "Ecommerce",
    excerpt: "A bilingual grocery ecommerce starter combining a responsive storefront with checkout, repeat shopping and merchant administration.",
    content: "<p>This grocery ecommerce starter pairs a familiar shopping experience with the operational tools needed to manage a catalogue, stock and orders. The storefront supports বাংলা and English.</p><h2>Shopping and store operations together</h2><ul><li>Product search, filtering, variants, favourites and a persistent cart.</li><li>Guest and account checkout with delivery areas and order history.</li><li>Shopping lists, regular purchases and recipe-based shopping.</li><li>Permission-scoped administration for products, orders, inventory and merchant content.</li></ul>",
    featuredImage: "/images/work/grocery-cover.webp", imageAlt: "FreshCart grocery storefront with orange and green branding and a fresh-produce hero",
    tags: ["বাংলা / English", "Storefront", "Merchant tools"], technologies: ["Next.js", "TypeScript", "Express", "MongoDB"],
    year: 2026, order: 3, status: "published", publishedAt: "2026-10-30T09:00:00.000Z", isFeatured: true,
    seoDescription: "A বাংলা and English grocery ecommerce starter with product discovery, checkout, shopping lists and merchant administration.",
    caseStudy: {
      role: "Storefront design and full-stack development of the shopping experience and merchant tools.",
      problem: "Grocery shopping is repetitive and detail-heavy: shoppers need to find familiar products quickly, while merchants need accurate stock, order and delivery information.",
      goals: "Build a reusable bilingual store experience that supports both first-time checkout and everyday repeat shopping, with configurable store identity and delivery settings.",
      approach: "Develop a responsive Next.js storefront with an Express API and a MongoDB production storage path. Include a credential-free local demo so the shopping experience can be explored with sample data.",
      decisions: "Make shopping lists and regular purchases part of the main experience.\nKeep store identity, market settings and delivery areas configurable.\nTreat demo orders separately from real delivery and payment operations.",
      challenges: "Handling checkout recovery, changing product availability, bilingual merchant content and the distinction between an attractive demo and a configured production store.",
      outcome: "A configurable source-code starter with a bilingual storefront, repeat-shopping tools and merchant administration. A local demo makes the shopping experience available with sample data. Production operation requires the documented database and service configuration.",
      lessons: "A reusable ecommerce product needs clear operational boundaries. Repeat shopping and merchant workflows deserve as much attention as the homepage.",
    },
    gallery: [
      image("grocery-home", "FreshCart demo storefront homepage with category navigation and a grocery delivery hero", "Demo storefront: product discovery, category navigation and the grocery brand identity.", 1265, 712),
      image("grocery-products", "Grocery product catalogue with product cards and shopping controls", "Product catalogue captured in the local demo environment.", 1424, 1312),
      image("grocery-bangla", "Bengali grocery storefront on a mobile screen", "বাংলা storefront snapshot showing the mobile shopping experience.", 360, 779),
      image("grocery-lists", "Grocery shopping list interface", "Shopping lists support the recurring nature of everyday grocery shopping. Demo interface snapshot.", 1265, 712),
    ],
  },
  {
    title: "Steady — Routine App", slug: "steady-routine-app", category: "Mobile App",
    excerpt: "An Android routine and habit tracker with daily planning, flexible schedules, progress history and a focused, local-first experience.",
    content: "<p>Steady helps turn a daily intention into a small, visible next action. The product centres on Today: what is planned, what is next, and what has already been completed.</p><h2>Designed for everyday follow-through</h2><ul><li>Habits and routines with repeat schedules and rescheduling.</li><li>Quick progress actions, history and daily notes.</li><li>A focus timer and progress summaries.</li><li>Local SQLite storage, backup and restore, and reusable routine templates.</li></ul>",
    featuredImage: "/images/work/steady-cover.webp", imageAlt: "Steady routine tracker Today screen displayed in a phone frame on a warm cream background",
    tags: ["Habit tracking", "Local-first", "Android"], technologies: ["React Native", "Expo", "TypeScript", "SQLite"],
    year: 2026, order: 4, status: "published", publishedAt: "2026-10-30T09:00:00.000Z", isFeatured: true,
    seoDescription: "Steady: an Android routine and habit tracker with daily planning, flexible schedules, progress history and local SQLite storage.",
    caseStudy: {
      role: "Product design and mobile development with React Native, Expo and TypeScript.",
      problem: "A routine tracker can become another task to maintain. Daily actions need to remain quick while schedules, missed days and progress records stay understandable.",
      goals: "Create a calm Today view, flexible recurring schedules and meaningful progress feedback without requiring an account for the core local tracking experience.",
      approach: "Build around daily habit actions, a schedule view and recorded progress, with SQLite persistence on the device. Iterate on the Today screen to make the next action more visible.",
      decisions: "Keep core records local and provide explicit backup and restore.\nSeparate planned dates from actual progress so schedules and history remain understandable.\nUse small progress actions and a focus timer rather than requiring long forms for every update.",
      challenges: "Making repeat schedules, rescheduling and progress counting agree, while supporting narrow screens, different themes and evolving native builds.",
      outcome: "An Android-focused product with local habit and routine management, progress history, backups and installable build artifacts. The gallery distinguishes the newer Today preview from earlier Classic screens. Newer native features, including the Android widget, require a later build.",
      lessons: "Habit software works best when the interface supports the next small action. Accurate progress rules and recoverable local data are essential to trust.",
    },
    gallery: [
      image("steady-today", "Steady Today sample screen with a weekly calendar, reading habit, water progress and Add habit button", "Modern Today preview with sample habits: the next action and daily progress at a glance.", 360, 800),
      image("steady-schedule", "Earlier Classic routine app schedule screen with a sample QA habit", "Earlier Classic interface: schedule navigation and a sample habit. This screen predates the Modern Today design.", 360, 800),
      image("steady-progress", "Earlier Classic routine app weekly progress summary and completion chart", "Earlier Classic interface: weekly completion and progress summaries using test data.", 360, 800),
    ],
  },
];

export function mergeWorkProjects(records: Array<ContentItem & { publishedSlugs?: string[] }>) {
  const overridden = new Set(records.flatMap((item) => [item.slug, ...(item.publishedSlugs || [])]));
  return [...workProjects.filter((item) => !overridden.has(item.slug)), ...records]
    .filter((item) => item.status === "published" && !item.deletedAt)
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || b.publishedAt.localeCompare(a.publishedAt));
}
