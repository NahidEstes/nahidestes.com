# Selected work

The `/work` page contains four authored project entries: Dune & Grills, Homely,
Grocery Ecommerce and Steady. Content is in `lib/work-projects.ts`; images are
bundled in `public/images/work`. The homepage, project details and sitemap use
the same public project data. Public search merges the same projects with the
other database-backed content when a database is configured.

## Editing and persistence

With no `MONGODB_URI`, the four repository entries are available directly.
This does not enable demo mode for the rest of the site. Existing site settings,
articles, authentication, messages and other database features retain their
existing configuration requirements.

With a database configured, project records override repository entries by slug.
Drafts, scheduled records and trashed records suppress their matching repository
entry. Database connection failures are reported rather than ignoring an editor's
visibility choices. Project order takes precedence over publication date.

Run `npm run import:work` with the intended database configured to create the four
entries in the existing admin. The script inserts missing slugs only, preserves
existing records and populates search fields through the model's save hook.
It does not change settings, credentials, other collections or existing projects.
Do not run the site's general sample seed to import these entries.

## Content evidence

Copy was checked against these sibling project sources on 30 October 2026:

- `duneandgrills/docs/functional-ordering-phase.md` and frontend/backend packages:
  customer ordering, cashier POS, kitchen, admin, order lifecycle and loyalty.
- `Home Inventory/README.md`, `web app/README.md` and `mobile app/README.md`:
  private household web/Android apps, shared Workers API and D1, shopping and item flows.
- `Grocery Ecommerce Site/README.md`: bilingual starter, demo boundaries,
  checkout, catalogue, shopping lists, merchant tools and unverified integrations.
- `Routine App/README.md` and its referenced feature notes: local routines,
  history, schedules, backups, Today iterations and native build limitations.

No business metrics, paying-customer counts, public demo URLs, repository links
or claims of verified payment transactions were invented.

## Images

`node scripts/prepare-work-images.mjs` reproduces the 10 WebP screenshots and four
covers from sibling projects; its explicit source map is the asset provenance.
The source project files are read only. The 14 current images and one legacy
image together are about 667 KB. Runtime rendering does not require access to
the sibling folders.

- Dune: captured homepage and menu interface snapshots, not design concepts.
- Homely: implemented shopping component preview with sample data, explicitly
  labelled as a component preview, not the private household account.
- Grocery: demo-store home, catalogue, Bengali mobile and shopping-list snapshots.
- Steady: sample Modern Today preview and two earlier Classic test-data screens.
  Captions distinguish versions. The Modern Today cover is a browser preview,
  not a claim about the currently distributed APK.

No household records, merchant finance screens, credentials or signing assets
are included. Covers compose the inspected screenshots into presentation frames.
The Dune hero uses a cropped detail with the obsolete update banner and captured
scrollbar excluded. The earlier `dune-home.webp` path is retained for old links.
Only the named, bundled image paths are accepted as local content image URLs;
the existing remote-host policy remains in place.

## Validation

Run `npm run test:work`, `npm run typecheck` and the existing content/search tests.
With the preview running, `node scripts/check-work-http.mjs` checks all four
detail routes, metadata, linked images and the missing-project boundary.
For local viewing without configured site services, explicitly set
`DATA_DEMO_MODE=true` for the preview process and run `npm run dev -- --port 3100`.
This demo flag is for previewing the surrounding site, not a production setting.

## Story & Process detail layout

All four detail pages follow the selected dark-olive/ivory reference: a split
hero, role and stack facts, sticky section navigation, numbered challenge and
solution sections, a project-specific three-step workflow, key decisions beside
an interface image, an accessible screenshot lightbox strip, and a dark lessons
section with contact and next-project links. The next-project link cycles through
the four published projects in their display order.

`lib/work-story.ts` holds the presentation labels and workflows. Narrative copy
still comes from the existing project/case-study fields. Separate decision
paragraphs with newlines to display individual decision rows. Single-paragraph
editor content remains intact, and custom projects fall back to generic labels.
Feature details and implementation challenges remain available in expandable
sections. Empty optional sections do not get navigation links.

Layout verification: all four routes and image assets respond successfully;
the six project tests and 29 existing content/search tests pass. Production build,
TypeScript and lint pass. Browser checks covered desktop, 390px and 320px widths,
light/dark appearance, anchor positioning and active navigation, lightbox next/
close, and the next-project cycle. All displayed article images loaded and no
browser console errors were recorded. Desktop screenshots are saved under
`output/work-story-layout/`. Verification used the local preview with explicit
demo mode for the surrounding site; no deployment or database import was run.
