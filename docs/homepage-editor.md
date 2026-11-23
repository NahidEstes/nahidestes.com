# Homepage editor

Open `/admin/homepage` as an administrator. Choose Hero, Selected Work,
Photography, Places & Culture, Journal or About to edit one section at a time.
The live section preview follows your changes, with desktop and mobile views.
On small screens, use Show preview and Back to editing. The admin navigation
collapses behind Menu on mobile.

## Photos

Change photo supports upload, the saved media library and a direct image URL
from an existing approved image host. Uploads accept still JPG, PNG or WebP
files up to 3 MB. The server verifies the actual image format and pixel count,
removes metadata, rotates and resizes to at most 2400 × 2400, and stores an
optimised WebP in MongoDB's `mediaassets` collection. Add a fresh image description
after choosing a different cover photo.

`/api/upload` and `/api/admin/media` require an administrator. Uploaded images
are public at immutable `/media/<id>` URLs so published pages can display them.
No external upload account or local persistent filesystem is needed. Existing
remote image URLs remain supported. Include `mediaassets` in database backups;
image data counts toward MongoDB storage usage.

## Content and buttons

Automatic selection follows the public homepage's featured/latest selection.
Choose manually searches published, non-trashed database content. Select cards
and use their drag handles, up/down buttons or keyboard arrow keys to order them.
The existing homepage layout shows 2 projects, 4 galleries, 3 place stories and
3 journal articles. Switching back to Automatic keeps the manual choices for
later. Existing references retain their previous selection behaviour.

Repository portfolio projects are available automatically; to manage or select
them manually in the CMS, import them as described in `work-portfolio.md`.

Hero button destinations offer the existing site pages, homepage section
anchors and a custom safe link. Clear both a button's text and destination to
hide it. About's profile photo and fallback biography come from Site Settings.

## Save and preview

Save changes publishes validated homepage settings and refreshes the homepage.
The sticky toolbar shows unsaved changes and a successful save time. Inline
errors lead back to the relevant section. Failed requests retain the current
draft in the editor; leaving with unsaved changes triggers a warning. Drafts
are not automatically restored after closing the browser.

Full page preview stores the existing private preview draft and opens
`/admin/homepage-preview`; it does not publish the draft. A fallback Open preview
link is available when the browser blocks a new tab. Live section preview is a
compact representation; use Full page preview to inspect the real website.

## Verification

- `npm run test:homepage`: schema, selection compatibility, order, upload bytes,
  limits and origin handling.
- `npm run test:homepage:http`: real Next.js server, NextAuth, local MongoDB,
  photo upload/retrieval/cache, library, saved ordering, content search and
  private preview. Requires a current production build and local MongoDB on
  port 27017. Uses and removes a dedicated `nahidestes_qa_site_http_*` database.
- `npx tsx tests/homepage-ui-preview.ts`: temporary loopback preview with sample
  content, real authenticated routes and a disposable database. It closes and
  cleans up after 30 minutes. No production credentials are used or printed.

For a build without configured site data, set `DATA_DEMO_MODE=true` only for the
build command. This workspace's production build was verified with that explicit
demo flag; runtime HTTP tests use their isolated database with demo mode off.
The font files are bundled locally with their OFL licences under `public/fonts`.
