# Site improvement operations

This implementation extends the existing website and preserves its editorial
layout, article editor, authentication, search, comments and HTTPS image system.
Newsletter routes/forms/subscriber tools are intentionally unchanged. No hosting
configuration, email delivery, production migration, production backup or restore
is performed automatically.

## Features and entry points

- `/admin/messages`: paginated searchable inbox, unread badge, message details,
  status/archive controls, private notes, mailto reply and confirmed deletion.
  Existing messages and optional project inquiry fields use `ContactMessage`.
- `/admin/settings`: saved identity, tagline, contact email/social links and
  explicit contact details. Missing/placeholder socials are hidden publicly.
  Availability is shown only when configured.
- `/saved`: browser-only typed bookmarks with legacy ID/slug compatibility.
  `/api/saved` resolves at most 100 references against published, non-trashed
  Journal and Places stories. The page is noindex and absent from the sitemap.
- `/admin/projects/...`: optional role/problem/goals/approach/decisions/challenges/
  outcome/lessons fields. `/work/[slug]` renders only populated case-study fields,
  existing technology/year/links/gallery and a contact CTA.
- `/admin/services` controls `/work-with-me`, with no invented default service
  claims. Contact inquiry type/project/budget/timeline are optional and appear
  in the same inbox.
- `/admin/scheduled`: UTC-backed Riyadh controls, overdue count, last run and
  record-level failures. `/api/admin/publishing` supports an admin manual run.
- `/admin/homepage`: focused controls for the original hero and five sections,
  stable ordered public references and visibility. Preview stores a private
  draft at `/admin/homepage-preview`; saving publishes only validated settings.
- `/admin/curated`: explicit draft/published topic and destination CRUD,
  stable references, exact taxonomy and featured ordering. Public pages have
  canonical metadata, breadcrumbs, filters, pagination and sitemap eligibility.
  Publishing requires a meaningful introduction and available public content.
- `/admin/redirects`: old content paths map to stable target IDs. Proxy returns
  308 before rendering, resolving the current public canonical URL directly.
  Draft/trash targets, private paths, loops, chains and duplicate sources are
  rejected. Slug changes and article revision restoration reserve the old URL;
  subsequent edits retain previously published slugs without changing old URLs.
- `/admin/health`: bounded local editor-schema validation, required image/alt/
  field issues, optional SEO recommendations, unavailable references and overdue
  items. Select “All records” to run a manual check even on healthy records.
  Remote checks accept a record ID, not arbitrary URLs; check at most six images
  concurrently, only supported HTTPS hosts, revalidate redirects, reject private
  DNS answers and pin a validated address. HEAD denial/timeouts are inconclusive,
  not proof an image is broken. Rechecking locally does not request remote images.
- `/admin/settings`: password change and read-only backup-readiness guidance.

## Environment and security

### Implementation file map

- Inbox/inquiries: `components/admin/messages-manager.tsx`,
  `app/api/admin/inbox/route.ts`, existing message/contact controllers,
  `models/ContactMessage.ts`, `components/ui/contact-form.tsx`.
- Settings/error behavior: `lib/data.ts`, `lib/db.ts`, `lib/diagnostics.ts`,
  `lib/public-settings.ts`, header/footer/contact and admin settings components.
- Reading list: `lib/bookmarks.ts`, `app/saved/page.tsx`,
  `app/api/saved/route.ts`, `components/article/saved-stories.tsx`.
- Case studies/services: `components/sections/project-case-study.tsx`,
  `components/admin/project-case-study.tsx`, `components/admin/services-settings.tsx`,
  `app/work-with-me/page.tsx`, project/settings models and configuration schemas.
- Publishing/homepage: `lib/publishing-job.ts`, `lib/scheduling.ts`,
  `app/api/cron/publish/route.ts`, `lib/homepage-config.ts`,
  `components/sections/home-page.tsx`, admin configuration/preview routes.
- Curation/redirects/health: `lib/curated.ts`, `lib/redirects.ts`,
  `lib/content-health-core.ts`, `lib/remote-image-check.ts`, corresponding
  models/admin managers/API routes, topic/destination routes, proxy and sitemap.
- Recovery/backup: `lib/password-security.ts`, `lib/password-policy.ts`,
  `lib/database-backup.ts`, `lib/auth.ts`, user/security models, password API,
  `scripts/reset-admin.ts`, `scripts/backup-database.ts`,
  `scripts/restore-test-database.ts`, `scripts/setup-maintenance.ts`.
- Verification/config: `tests/site-improvements*.test.ts`,
  `tests/site-http-fixture.ts`, `tests/isolated-build.ts`,
  `tests/site-ui-preview.ts`, `.env.example`, `.gitignore`, `package.json`
  and responsive additions in `app/globals.css`.

### Private configuration

Copy `.env.example` into an ignored local environment file. Never commit real
credentials, archives, recovery tokens or connection strings with credentials.
Never use `NEXT_PUBLIC_` for any secret.

- `MONGODB_URI`: explicit application database, e.g. local loopback database
  `nahidestes`. Compass is a client: the MongoDB service itself must be running.
- `AUTH_SECRET` / `NEXTAUTH_SECRET`: matching strong private values for the
  existing NextAuth JWT strategy; `NEXTAUTH_URL` must match the application origin.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD`: initial seed only; existing seed stays
  idempotent and stores bcrypt hashes. Do not use seed as a password-reset tool.
- `DATA_DEMO_MODE`: defaults off. Only literal `true` enables existing sample
  content when application reads fail. Keep false in production. Contact saves
  never pretend success, even in demo mode.
- `CRON_SECRET`: independent random value, at least 16 characters, server-only.
- Existing `COMMENT_IP_HASH_SECRET` and `NEXT_PUBLIC_SITE_URL` retain their purpose.
- Reset and backup variables are operator-only; see the sections below.

Public errors are generic and retryable. Server diagnostics log fixed event codes
only, not database exceptions, payloads, email addresses or secrets. A failed
contact submission retains the form and releases its loading state.

Admin controllers validate real sessions/roles and browser mutation origins.
Password changes require current password, matching confirmation, at least 12
characters and at most 72 UTF-8 bytes (bcrypt limit), and reject reuse. A MongoDB
rate bucket permits five attempts per admin per 15 minutes, failing closed on
database errors. Incrementing `authVersion` revokes all earlier JWTs on their
next protected request. Proxy's JWT gate is optimistic; protected controllers
and admin server pages do the database version check.

Other existing contact/search and remote-check rate limits are process-local;
multi-instance deployments should use a shared limiter if abuse warrants it.

## Search and maintenance setup

The following are read-only by default:

```text
npm run setup:search
npm run setup:maintenance
```

On the configured local application database, the verified search dry run found
14 records needing backfill and two legacy text indexes needing replacement.
All eight maintenance indexes were reported missing. Nothing was applied.
Re-run after taking a verified backup, review output and the existing
`docs/search-photography.md`, then deliberately run:

```text
npm run setup:search -- --apply
npm run setup:maintenance -- --apply
```

Search setup can replace legacy text indexes and backfill derived fields; this
requires explicit operator action. Maintenance setup only adds its specified
indexes (curated URL uniqueness/public queries, password-bucket TTL, inbox and
due-content queries); it never drops/replaces existing indexes or backfills.
Review duplicates before adding uniqueness. The scripts do not repair arbitrary
index conflicts automatically. Back up first and apply to the intended database
only. Public search fails clearly with 503 if database/index access is unavailable.

## Scheduling: hosting setup remains required

Four existing types are supported: posts, places, projects and photography.
UTC is stored; editor and schedule controls explicitly display Asia/Riyadh.
Each invocation leases a singleton job for 120 seconds and handles at most five
due records per type (20 total), using status/version conditions to avoid double
publishing. Publication timestamp is the original scheduled instant. Relevant
article/list/home/search/sitemap caches are refreshed after publication.
Invalid records stay scheduled, receive a 15-minute retry delay and are linked
from the job report. Editing a record clears that delay; correct it, then retry.
Subsequent jobs can progress past failed records. Overdue count includes failures.
The status shows the latest job, not an unbounded audit history.

The Vercel deployment URL in the existing project does not reveal the account's
plan. The plan could not be independently verified; confirm it before choosing
a frequency. According to [Vercel's current cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing),
Hobby allows once daily with timing up to 59 minutes within the scheduled hour;
Pro/Enterprise support once per minute. All cron expressions are UTC.

Operator-only examples for a future `vercel.json` change:

```json
{ "crons": [{ "path": "/api/cron/publish", "schedule": "0 3 * * *" }] }
```

That Hobby example runs in the 06:00 Riyadh hour, not exact-time publishing.
For a confirmed eligible paid plan, replace the schedule with `* * * * *`.
An existing trusted external scheduler can alternatively call the endpoint with
`Authorization: Bearer <CRON_SECRET>`; never put secrets in URL query strings.
[Vercel sends the configured secret as a bearer header](https://vercel.com/docs/cron-jobs/manage-cron-jobs).
No cron configuration has been registered or deployed by this task. Manual admin
runs are available in the meantime. Large backlogs need repeated invocations.

## Password recovery

No configured transactional email provider was found. There is deliberately no
public reset-request/delivery endpoint claiming it sent email. Server-only
recovery primitives generate random single-use tokens, store SHA-256 token hashes
and a 15-minute expiration, and atomically consume them while incrementing session
version. Raw tokens are never logged or persisted. A future approved email adapter
can use these primitives without touching newsletter functionality.

For now, use a private trusted administrator terminal:

1. Set `RESET_ADMIN_EMAIL` (or rely on `ADMIN_EMAIL`) in ignored server config.
2. Run `npm run reset:admin` to check the dry-run configuration.
3. Run `npm run reset:admin -- --apply` and enter the new password at the hidden
   prompt. Do not put passwords/email in command arguments or shell history.
4. An existing eligible admin is updated only; no account is created. Output is
   generic even when no account matches. Existing sessions are revoked.

For noninteractive private execution, `RESET_ADMIN_PASSWORD` may be injected by
an operator's protected environment. Remove it afterward; do not place it in
public CI logs. The initial seed variables do not automatically reset passwords.

## Database backup and restore readiness

Article revisions cover limited article snapshots, not the whole application.
Back up all application database collections: content and taxonomy, messages,
settings/homepage/services, comments, existing subscribers, users/password hashes,
revisions, curated pages, redirects and operational records, including indexes
and BSON types. Subscriber data is included in a whole-DB backup but subscriber
functionality is not changed. Privately preserve environment secrets/deployment
configuration separately. External URL image binaries are not copied; preserve
original media in the owner's secured storage. Database-level MongoDB users/roles
and cluster configuration require a separate operator backup strategy.

Install official compatible MongoDB Database Tools (`mongodump`, `mongorestore`)
and ensure PATH resolves them. These scripts use native gzip archives encrypted
with AES-256-GCM, not JSON exports. An owner-only temporary tool config keeps the
URI out of command arguments and logs. The archive never exists as a plaintext
file. Existing backups are never overwritten. Archives must be outside the Git
repository in an operator-created directory with private ACLs. Keep the random
32-byte key (64 hex characters) separately in a private secret store.

For the local standalone database, pause application/editor writes for the whole
dump and acknowledge `BACKUP_MAINTENANCE_ACK=true`: this is not an atomic live
snapshot/PITR service. Set `BACKUP_OUTPUT_PATH` to a unique absolute `.archive.enc`
path, `BACKUP_ENCRYPTION_KEY` privately, and the normal `MONGODB_URI`. Then:

```text
npm run backup:db
npm run backup:db -- --apply
```

The first command is dry-run; the second explicitly performs the backup. This
task did not perform a backup of the configured application database. For an
actual hosted/replica-set production DB, use its documented consistent snapshot
or PITR procedure as appropriate, with restore testing and access controls; do
not treat a standalone live dump as a guaranteed production snapshot.

Recommended operator policy: daily encrypted backups, an extra verified backup
before migrations, 7 daily/4 weekly/3 monthly versions, at least one secured
off-device copy, monthly restore drills and alerting on failed/missed jobs.
Nothing is automatically scheduled, retained, deleted or uploaded by this code.

Safe isolated restore drill:

1. Set `BACKUP_INPUT_PATH` outside the repository, the private encryption key,
   and `BACKUP_SOURCE_DATABASE` to the archived database name.
2. Set `MONGODB_RESTORE_URI` to an EMPTY loopback database named
   `nahidestes_restore_test_<unique-alphanumeric-suffix>`.
3. Run `npm run restore:test`, then deliberately `npm run restore:test -- --apply`.
   The whole authentication tag is verified before writes. The script refuses a
   nonempty target and any target other than the named isolated loopback pattern.
4. Compare collection/document counts, indexes/unique constraints, current slugs,
   statuses, gallery captions/dimensions/order, references, settings and roles.
   Check private visibility, redirects and real test authentication on the
   isolated application. Keep the test app isolated from production services.
5. Remove only the explicitly named disposable restore database after inspection.
   If a tool fails mid-restore, inspect that partial test database; rerun against
   a new empty name rather than dropping an unknown target.

The integration test performs this drill only with generated disposable records,
verifying all fixture collections/counts/index keys, roles and canonical slugs.
No script here overwrites a production database. Actual incident recovery must
be performed by an authorized operator: stop writes, verify a restore in a new
DB first, preserve the damaged DB, switch the application deliberately, verify
sessions/roles/content, and only then retire old data under a retention policy.
Refer to official [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/)
and [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/) guidance
for version/FCV, authentication and deployment compatibility.

## Local verification

```text
npm run typecheck
npm run lint
npm run build
npm run test:phase3
npm run test:comments
npm run test:editor
npm run test:search
npm run test:search:integration
npm run test:search:http
npm run test:improvements
npm run test:improvements:integration
npm run test:improvements:http
```

HTTP tests require a completed production build. Integration/HTTP tests create
and clean up only their exact `nahidestes_qa_*` and `nahidestes_restore_test_*`
names on local MongoDB. They never apply setup or restore to the configured DB.
They use generated disposable credentials and suppress server output.
Each HTTP/UI server uses a temporary runtime build copy (without environment
files), so its ISR/image caches never write into the normal localhost build or
another test server. Temporary dependency junctions are unlinked before cleanup.
UI QA should cover 375/768/1024/1440px, both themes, empty/error states, keyboard
focus, responsive menus, confirmation dialogs and contact failure retention.
The completion report records the actual checks performed and any limitations.

### Verification recorded for this change

Typecheck, lint, the production build, all relevant existing suites, and the
new unit/integration/authenticated HTTP suites passed. A Windows build worker
terminated once during an initial run; subsequent ordinary builds completed.
An HTTP server also terminated once during repeated concurrent QA. Repeated
homepage checks exposed shared test cache contamination; HTTP/UI runtime build
copies and unique private-preview assertions now isolate the runs.
The final HTTP rerun passed after a fresh build, and the normal homepage artifact
hash was unchanged before/after that run. No disposable QA databases or runtime
build folders remained after cleanup.
No typecheck/lint failures were disabled or ignored.

Browser QA used Computer Use against a disposable loopback fixture, not the
configured application DB: 375, 768, 1024 and 1440px, light/dark themes, all new
management screens and the saved/services/project/curated public pages. Checked
overflow, mobile navigation/focus outlines, dialog Tab trap/Escape/focus return,
bookmark-to-reading-list flow, inbox note/read/unread badge updates and contact
failure retention/loading release. Mobile navbar clipping and low-contrast
contact status text found during QA were fixed and rechecked in the new build.
The case-study gallery was also checked at all four widths in both themes:
image buttons stay inside their figures, preserve image ratios and do not cover
the following CTA. Lightbox captions, Escape and trigger-focus restoration passed;
banner images remain non-clickable. Final verification passed 59 reported test
nodes across the existing/new suites, with no failures or skipped tests.
Only deliberately generated QA records/archives were removed after testing.

The configured DB still needs the reviewed search/maintenance setup above.
Hosting plan and external scheduler are not configured or independently verified.
Email-based recovery remains unavailable without an approved delivery adapter.
Backup scheduling/storage/retention are operator procedures, not an automatic
service. Remote HEAD checks may be inconclusive. Legacy sitemap pagination for
Journal/Places/Projects is capped at the existing 100 records per type; splitting
large sitemaps is a separate scaling concern.
