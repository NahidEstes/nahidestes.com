# Advanced search and photography collections

## Setup (required once per database)

Use the server-only `MONGODB_URI` already configured. No new paid service, credentials, upload integration or dependency is required. Search needs MongoDB 4.4+ (`$unionWith`). The application never automatically replaces a text index or migrates production records.

1. Back up the database and pause content editing during setup.
2. Run `npm run setup:search` (dry run; no database/index writes). Review the record and legacy-index counts.
3. Run `npm run setup:search -- --apply --replace-text-indexes` deliberately against the intended database. This backfills plain-text search fields, consolidates old photography arrays and creates the indexes. Only text indexes on the four content collections are replaced; unique slug indexes are retained.
4. Restart the application, then test `/search?q=tea` and `/photography`.

MongoDB permits only one text index per collection. The script backs up previous text-index specifications before replacing them with `public_search_v1`. It is idempotent and retains stable photo IDs. It never publishes content or changes slugs, selected covers, publication status or timestamps.

## Compatibility and rollback

`PhotographyGallery.gallery` is canonical. Each photo has an `id` and `order`; metadata is optional. Before conversion, normalization merges `gallery` with missing legacy `images` URLs, preserving canonical values and legacy captions. `photoSchemaVersion: 1` means only `gallery` is read, including intentionally empty arrays. Saving an old collection consolidates the arrays and unsets `images`. `coverImage`/`description` remain compatible aliases of the editor's `featuredImage`/`excerpt`.

Setup stores the original touched fields and index specifications in `codex_search_photography_backup_v1`, in the same database. Keep this backup until verification is complete. For rollback, pause content writes and stop the application. While the current source and setup command are still available, run `npm run setup:search -- --rollback` to inspect, then add `--apply` to restore; finally deploy the prior application and restart. Records whose version changed since backfill are skipped to avoid overwriting subsequent edits; restore those individually from a reviewed database backup. Do not delete the backup collection without a verified recovery copy.

## Search contract and ranking

`GET /api/search` accepts `q` (120 chars), `type` (`all`, `posts`, `places`, `photography`, `projects`), `category`, `tag`, `location`, `country`, `technology`, `sort`, `page` (1–50), and `limit` (1–24). `suggest=1` requires two characters and returns at most six results. Response: `results`, `applied`, exact `pagination.total`, `typeCounts`, and bounded `filterOptions`. All response fields are explicitly selected and serialized; no user, subscriber, draft, scheduled, trashed or preview data is returned. Database failures produce a recoverable 503, never sample-content fallback. Search pages are SSR and `noindex, follow`; search is excluded from the sitemap.

Search uses a single text index containing plain-text title/description/excerpt/photo captions plus category, tags, country, location and technologies. Article HTML bodies are not indexed. Admin saves refresh derived fields; bulk taxonomy changes are indexed directly. An indexed, escaped lowercase title-prefix branch supports incomplete title suggestions. Text token matching is not fuzzy search. Ranking is comparable across collections: exact title (4), all query terms in title (3), any term in title (2), other indexed matches (1); publication/creation date descending is the secondary key, with ID/type tie breakers. Raw MongoDB text scores are intentionally not compared.

Each collection returns at most `page*limit` projected candidates; merging these bounded prefixes produces the correct combined page. Counts are calculated on the complete matching set. Queries have a five-second database time budget; filter lists are capped at 100. Pages past 50 require refining the query. Relevant filters are shown per type and pagination resets on form/tab changes. The existing process-local rate limiter allows 90 API searches/minute/IP; it is not a distributed anti-abuse service. Behind a proxy, configure trusted forwarded IP headers at the deployment layer.

## Images and collections

Use direct HTTPS URLs from the existing exact host allowlist: Unsplash images, Pexels images, ImgBB direct images (`i.ibb.co`, not viewer pages), and existing Cloudinary-hosted URLs. Cloudinary uploads remain disabled. No broad remote patterns or file picker is added. Optional photo dimensions preserve aspect ratios and reserve space; unknown dimensions use a contain-fit frame, never fabricated camera/travel metadata. Third-party URLs can expire. Cover images are separate from the navigable photo sequence; selected photos can be copied into cover fields. Related references contain both content type and ID and are resolved against current published, non-trashed records.

## Verification

`npm run test:search` tests validation, ranking, projection, canonical mapping and pagination. `npm run test:search:integration` uses a separate temporary local MongoDB database (never the configured application database), tests indexed queries and public visibility, then drops only its own prefixed test database. It expects MongoDB on `127.0.0.1:27017`.

After `npm run build`, run `npm run test:search:http` for the real authenticated collection API workflow, draft preview, publication, related-reference visibility, optimistic edit conflicts, URL validation, Trash and editor permissions. This starts a temporary local production server with generated test-only accounts/secrets and a separate disposable database. Credentials are never printed or persisted in the repository.

### Verified implementation (2026-10-08)

- 24 unit/regression tests, the isolated MongoDB integration test, and the authenticated production-server HTTP test passed.
- `npm run typecheck`, `npm run lint`, and `npm run build` passed. The build contains no temporary QA routes.
- Browser checks at 375, 768, 1024 and 1440px found no horizontal overflow in search/collection pages. URL filters, Enter submission, refresh and Back/Forward preserved state; stale suggestions were hidden.
- Lightbox arrow navigation, touch-sized mobile controls, Escape, focus trapping/restoration and background scroll lock were checked. Native touch swipe was retained but was not physically exercised on a touch device.
- The admin visual photo editor was checked with isolated mock saves for reordering, stable input focus while editing URLs, duplicate/removal confirmation, cover selection and related-article attachment. Real authenticated API tests separately verified create/edit/preview/publish/Trash and editor restrictions.
- HTTP tests verified SSR search, `noindex, follow`, sitemap public-only photography URLs, disabled uploads, and recoverable errors when a test-only search index is missing.
- Migration dry-run/apply/idempotence/rollback were tested only on disposable local databases. On the configured application database, only the dry run was executed: 4 posts, 3 places, 3 projects and 4 photography collections need backfill; two legacy text indexes need explicit replacement. No production migration was applied.
- The development environment reports a slow-filesystem advisory for the existing F: drive. Final lint and production build report no code warnings. Temporary QA records/accounts/databases/server processes and mock route files were removed; screenshots use clearly named QA fixtures, not published personal collections.
