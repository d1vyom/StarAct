# Marketplace Layout and Owner Photos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the approved responsive marketplace and secure owner-provided cover photos on localhost, preserving existing accounts and trade flows.

**Architecture:** Reuse Next.js's same-origin gateway, FastAPI's UUID ownership/visibility checks and the existing marketplace components. Store normalized photos in private local Supabase Storage, with additive Alembic asset metadata and bounded persisted cleanup. No hosting or billing work.

**Tech Stack:** Existing Next.js 16/React 19/Tailwind 3, FastAPI/SQLModel/Alembic/PostgreSQL, local Supabase Auth/Storage, httpx; add only Pillow==12.3.0 for image decoding/re-encoding (current PyPI release checked 14 October 2026).

**Spec:** docs/superpowers/specs/2026-10-14-marketplace-owner-photos-design.md (user approved).

**Execution:** Native, preserving the user's earlier selection: implement inline, then one fresh independent whole-change review. This plan is awaiting user review; approval of the specification did not approve this previously unwritten plan.

## Global Constraints

- Entire platform stays local until a production backend budget is available. No public preview, hosted Supabase activation/migration, paid resource, or billing change.
- Both Vercel deployment guards remain false; commit/push on codex/staract-network-rebuild; main untouched. Preserve untracked output/ and unrelated user work.
- Keep charcoal/green tokens, Inter interface text, Michroma wordmark, shared navigation and fixed single-mode behavior. No copied private reference assets or invented live businesses/photos.
- One optional cover per Supply or Demand. Pending owners may attach photos to private drafts; public posts still require verified businesses and current UUID ownership.
- JPEG/PNG/WebP input only; maximum 5 MiB, 20 million decoded pixels, 5 MiB plus 64 KiB total multipart body. Reject animation, SVG, corrupt/mislabeled images and extra files.
- Metadata-free WebP output: longest side at most 1600 px; maximum 2 MiB. At most 20 upload attempts/account/hour, with committed reservations; failed admitted attempts consume quota.
- No database locks across provider HTTP calls. Recheck ownership, ordered-demand status and expected photo before activation. An ordered demand cannot have its photo changed; photo-only changes may run during supplier matching.
- No browser service/bearer credentials, raw object keys or signed provider URLs. Photo responses are private/no-store with a safe fixed content type and nosniff.
- Alembic is the only application schema path; startup never creates tables. Explicit reviewed local targets/backups; tests use disposable databases/providers, never retained or hosted data.
- Do not install dependencies or rebuild the shared frontend beside a running preview. Stop/restart only recorded owned processes after PID/creation-time/command validation.

## Review Focus

1. A response lost after listing creation must not trigger automatic creation replay; a known saved ID must survive photo failure (Task 6 browser tests).
2. Photo access must disappear after visibility, verification or ownership changes even with an old image URL; existing downloaded bytes cannot be revoked (Task 3 API tests).
3. A removal/replacement competing with an in-flight upload must not erase the winning cover; stale cleanup must not delete an active asset (Task 2 PostgreSQL concurrency tests).
4. A file with harmless extension/MIME but malformed content, excessive pixels or multiple frames must be rejected before storage, including streamed bodies without Content-Length (Tasks 1 and 3 tests).
5. A stopped or misconfigured Storage service must leave login/text-only browsing available and preserve the existing cover on replacement failure (Tasks 4 and 7 integration tests).

## File and interface map

New backend services are focused: photo_processing.py validates pixels/bytes;
photo_storage.py owns bounded provider requests; post_photos.py owns the asset
lifecycle and authorization. A post_photos router owns HTTP/multipart transport.
Use existing settings, admission counters, serializers and BackgroundTasks rather
than adding a storage framework, a queue dependency or a parallel identity system.

New frontend post-photo.tsx owns cover/placeholder rendering; post-photo-field.tsx
owns native file selection and preview. Existing PostForm owns saved-ID/retry
state; existing PostList owns URL filters. Existing API request() already supports
FormData and CSRF, so extend it rather than adding a second HTTP client.

Run backend commands from backend/, frontend commands from frontend/, and Windows
operational checks from the repository root. Every task follows red → green →
refactor, and records actual commands/results in the ignored execution ledger.

### Task 1: Additive photo metadata and safe image normalization

**Files:** modify backend/app/models.py, backend/requirements.txt, backend/tests/conftest.py, backend/tests/test_migrations.py; create backend/alembic/versions/c1014a000007_post_photos.py, backend/app/services/photo_processing.py, backend/tests/test_photo_processing.py.

**Interfaces:** `NormalizedPhoto(data: bytes, width: int, height: int)` and `normalize_photo(data: bytes, content_type: str) -> NormalizedPhoto`. Model `PostPhotoAsset`: UUID id, integer post_id, unique object_key, width/height/byte_size, state (staged/active/cleanup/failed), created_at, lease_until, cleanup_attempts, next_attempt_at, cleanup_started_at, generic error. RFQ gains nullable photo_asset_id referencing the asset; object association is checked against post_id. Migration revision c1014a000007 follows c1011a000006.

- [ ] Write migration regressions: fresh upgrade has photo metadata/indexes; baseline-to-head preserves legacy rows/null owners and starts all posts photo-free; anon/authenticated cannot access the asset table directly. Add parameterized decoder tests with generated in-memory JPEG/PNG/WebP and malformed/animated/oversize fixtures, including EXIF orientation and metadata stripping.

  Core assertions for `test_normalization_bounds_and_strips_metadata` (generate jpeg_bytes_with_exif in the test):
  ```python
  image = normalize_photo(jpeg_bytes_with_exif, 'image/jpeg')
  assert max(image.width, image.height) <= 1600
  assert len(image.data) <= 2 * 1024 * 1024
  with Image.open(BytesIO(image.data)) as decoded:
      assert decoded.format == 'WEBP'
      assert not decoded.getexif()
  ```
- [ ] Run `python -m pytest tests/test_migrations.py tests/test_photo_processing.py -q`; observe failures for missing schema/normalizer. Use TEST_POSTGRES_URL only for the validated disposable loopback staract_test control DB; conftest creates child databases.
- [ ] Add the minimal schema and normalizer. Pin Pillow==12.3.0 after checking its current security status; reject pixel/byte/frame/format limits before expensive decode. Re-encode once, longest side 1600, WebP quality 80; reject output above 2 MiB. Map invalid input to a safe 422, input size to 413. Close decoder/buffer resources.
- [ ] Isolate new storage settings in conftest so private developer environment cannot be inherited. Run the focused suite and inspect upgraded PostgreSQL privileges; expected green, with only explicitly documented platform-specific skips.
- [ ] Commit/push the tested metadata and normalization change.

### Task 2: Private storage and atomic asset lifecycle

**Files:** create backend/app/services/photo_storage.py, backend/app/services/post_photos.py, backend/tests/test_post_photos.py, backend/tests/test_photo_concurrency.py, backend/scripts/photo_cleanup.py; modify backend/app/core/config.py, backend/app/main.py, backend/.env.example.

**Interfaces:** storage functions `put_photo(key: str, data: bytes) -> None`, `read_photo(key: str) -> bytes`, `delete_photo(key: str) -> None` use settings.supabase_url and server-only settings.supabase_storage_key, fixed bucket staract-post-photos. Domain functions `admit_photo_upload(session, post_id, principal, expected_version) -> None`, `replace_photo(session, post_id, principal, expected_version, image: NormalizedPhoto) -> PostPhotoAsset`, `remove_photo(session, post_id, principal, expected_version) -> None`, `cleanup_photos(limit: int = 20, retry_failed: bool = False) -> dict[str, int]`. Expected version is an asset UUID or literal none. Admission checks current ownership/order/precondition and commits quota before decoding; replacement rechecks authority and does not charge a second time.

- [ ] Write tests proving immutable server-generated keys, no provider redirects, bounded errors, private bucket use, wrong-owner denial and preserving the previous asset on provider failure. Add PostgreSQL races for two replacements, replacement versus removal, ownership/order changes during upload, and stale cleanup claims. Assert the winner remains active and no locks are held during simulated provider waits.

  Final assertions for `test_replacement_loser_cannot_delete_winning_cover` (use Event-controlled provider waits and separate PostgreSQL sessions):
  ```python
  assert stale_request_status == 409
  assert refreshed_post.photo_asset_id == winner.id
  assert winner.object_key not in provider_deleted_keys
  assert losing_asset.state in {'cleanup', 'failed'}
  ```
- [ ] Run `python -m pytest tests/test_post_photos.py tests/test_photo_concurrency.py -q`; observe missing lifecycle/storage failures, not environment failures. Use generated image bytes and an httpx MockTransport for deterministic provider failures; real provider proof belongs to Task 4.
- [ ] Implement trusted fixed-origin/key validation, no credential output, HTTP connect/read/write/pool timeouts of 3/10/10/3 seconds, no redirects and a 2 MiB download ceiling. Empty/missing configuration raises a safe 503 only for photo operations. No startup network call is required for ordinary login or text browsing.
- [ ] Implement staged DB reservation, committed quota consumption, upload outside transactions, then compare-and-swap activation against expected current photo, staged lease and current authorization. Require a pending upload's lease to remain valid. Preserve old covers on failure/conflict and persist cleanup intent, including failures after provider success.
- [ ] Implement cleanup in batches of at most 20: staged reservations expire after 15 minutes; claim each asset immediately before its delete with a fenced 60-second lease, recheck no RFQ references it, delete outside DB locks, and fence completion. Stop after five failed automatic attempts total, scheduling retries after failures 1–4 at 60, 120, 240 and 480 seconds. Persist failed rows for explicit --retry-failed. Treat provider 404 as success. Crash/late completion cannot activate an expired or cleanup asset.
- [ ] Hook bounded recovery after the photo table exists; never create schema at startup. Startup requeues expired reservations/claims using DB work only and schedules one bounded cleanup batch without awaiting provider HTTP before application readiness; photo mutations also schedule a bounded batch. Due retries remain persisted for subsequent runs, including the explicit CLI. The CLI requires an explicit loopback DATABASE_URL and bounded --limit (1–20); output counts/generic failures only. Run the focused suite including PostgreSQL races and startup no-schema-change regression; expected green. Commit/push.

### Task 3: Photo endpoints, descriptors and gateway protections

**Files:** create backend/app/api/routers/post_photos.py, backend/tests/test_photo_api.py; modify backend/app/main.py, backend/app/services/marketplace.py, backend/app/api/routers/marketplace.py, backend/app/schemas.py, frontend/src/lib/server/gateway.ts, frontend/tests/gateway.spec.ts, frontend/src/lib/api.ts.

**Interfaces:** `PhotoDescriptor {version: string; url: string; width: number; height: number; alt: string}`; MarketplacePost.photo is descriptor or null. Descriptor URL is `/api/backend/posts/{id}/photo?v={asset UUID}`. FastAPI exposes GET/POST/DELETE `/api/posts/{post_id}/photo`; mutations require `If-Match: "UUID"` or `If-Match: "none"` (428 missing, 422 malformed, 409 stale). POST accepts one file field named file. Success returns the current owned MarketplacePost; DELETE returns its photo:null representation. Client methods `api.uploadPostPhoto(id, file, version: string | null)` and `api.removePostPhoto(id, version: string | null)` produce those headers through existing request().

- [ ] Write API tests for public/owner read, anonymous/non-owner write denial, pending private draft, ordered denial, matching allowance, ownership/verification/visibility revocation, stale version GET, If-Match, quota and redaction. Assert downloaded bytes are normalized WebP and headers include private/no-store/nosniff. Public DTOs contain no object keys or new owner fields.
- [ ] Write gateway regressions for exact GET optional/POST user/DELETE user allowlist, POST-only photo multipart, forged-authority stripping, If-Match forwarding only on photo mutations, CSRF/origin rejection, boundary-size streamed bodies without Content-Length, binary no-store and provider redirect rejection. Run `npm run test:unit -- tests/gateway.spec.ts` plus `python -m pytest tests/test_photo_api.py -q`; verify red.

  Assertions for `photo routes have explicit method policies`:
  ```typescript
  expect(routePolicy('GET', 'posts/1/photo')).toBe('optional');
  expect(routePolicy('POST', 'posts/1/photo')).toBe('user');
  expect(routePolicy('DELETE', 'posts/1/photo')).toBe('user');
  expect(routePolicy('PATCH', 'posts/1/photo')).toBeNull();
  ```
- [ ] Implement photo authorization with the same owned_posts/public_posts rules as post detail; GET with a mismatched v returns generic 404. Bound the raw body before multipart parsing and cap the number of fields/files; do not trust Content-Length. Call admit_photo_upload before normalization so admitted malformed files consume quota. Restrict multipart exceptions to the photo POST and existing admin import; retain JSON limits elsewhere.
- [ ] Extend post_out with an optional asset argument and batch asset lookup in post_page; update every single-post serializer caller so text updates preserve photo metadata. Unknown/mismatched assets serialize as null, not a storage identifier. Keep the existing API kind enum unchanged.
- [ ] Add gateway/API client support with server-derived authority and fixed safe image headers. Run focused backend/unit suites plus `npm run typecheck` and `npm run lint`; expected green. Commit/push.

### Task 4: Repeatable local Storage and real provider rehearsal

**Files:** create backend/scripts/local_storage.py, scripts/prepare-local-photos.ps1, scripts/test_local_photos.py, frontend/e2e/marketplace-photos-auth.spec.ts; modify scripts/start-local.ps1, frontend/scripts/auth-local.cjs, frontend/scripts/e2e-local.cjs, frontend/playwright.auth.config.ts, frontend/playwright.config.ts, frontend/tests/auth-cleanup.spec.ts, frontend/tests/runtime-config.spec.ts, config examples as needed.

**Interfaces:** `python -m scripts.local_storage --check|--setup` reads server-only environment, validates loopback provider, and checks/creates private bucket staract-post-photos with WebP/2 MiB restrictions through provider APIs. `prepare-local-photos.ps1 -RuntimeFile <ignored file> -Apply` explicitly validates/backups/rehearses before local configuration/application Alembic changes. Startup gets `-EnablePhotos`, which enables actual Storage/PostgREST dependencies, validates bucket readiness and sets storage authority for the API child only. Missing storage reports photo unavailability without blocking text-only startup.

- [ ] Write offline tests for rejecting remote DB/provider origins, foreign project IDs, missing credentials, unsafe runtime paths, changed PID ownership and occupied unowned ports; verify no stop, migration, bucket mutation or secret logging on rejection. Pin API-only secret inheritance and preservation of SMTP/Auth settings. Run `python -m unittest scripts.test_local_photos scripts.test_local_smtp` and focused frontend runner unit cases; verify red.

  Assertions for `test_remote_target_refused_before_any_mutation` (invoke the preparation script with a temporary runtime file, sentinel config and fake private key):
  ```python
  assert result.returncode != 0
  assert provider_config.read_bytes() == original_config
  assert not mutation_marker.exists()
  assert fake_private_key not in result.stdout + result.stderr
  ```
- [ ] Extend the existing Auth runner to create a fresh project with API 15421, DB 15422, shadow DB 15420 and Mailpit HTTP/SMTP/POP3 15424/15425/15426; API/web remain 18000/13000. Refuse occupied ports and configure all enabled provider listeners before startup; enable Storage/PostgREST, keep Studio and other unnecessary services excluded. Resolve status against that exact project's configured loopback API rather than hard-coded 54321. Verify field names against the pinned CLI's generated config, not invented TOML keys. Do not reuse/change the retained preview provider for tests.
- [ ] Set SUPABASE_STORAGE_KEY only for the backend child; remove it from frontend child environment. Keep Auth integration browser traces/screenshots/video off. Include the new provider test in Auth-only matching and exclude it from fixture-only UI runs. Register exact run ownership before creating resources; reuse existing teardown fencing for interruption and cleanup.
- [ ] Implement local bucket setup/check via HTTP API and guarded operational scripts. Preserve original provider TOML/volumes and private SQL backups; never call hosted setup or write managed storage tables. Keep startup free of application migrations; preparation is an explicit separate operation. Validate backup restore on a disposable target before touching retained local data.
- [ ] Run `npm run test:auth:local -- marketplace-photos-auth.spec.ts` against disposable loopback PostgreSQL, with new provider accounts/photos. Prove real upload/read/replace/remove and direct anonymous/authenticated bucket denial; change post privacy/verification and prove gateway denial. Stop owned Storage and prove text reads/login remain available while photo mutation fails safely. Verify runner interruption cleanup and all offline tests. Commit/push.

### Task 5: Responsive marketplace browsing and cover cards

**Files:** create frontend/src/components/features/marketplace/post-photo.tsx, frontend/src/lib/marketplace-filters.ts, frontend/tests/marketplace-filters.spec.ts; modify frontend/src/components/features/marketplace/post-list.tsx, post-card.tsx, post-detail.tsx, frontend/e2e/marketplace.spec.ts, frontend/e2e/design.spec.ts. Add an original small warehouse illustration under frontend/public/illustrations/marketplace-warehouse.svg if needed; do not copy the reference or introduce a product-photo fixture as shipped content.

**Interfaces:** `PostPhoto({photo: PhotoDescriptor | null, title: string, className?: string})` handles lazy cover rendering/neutral placeholder/image failure. `marketplaceQuery(search: URLSearchParams) -> {kind: 'supply'|'demand'|'all'; apiQuery: string}` selects Supply by default and removes kind=all from API requests. `marketplaceTab(search, kind) -> string` preserves q/category/locality and resets page.

- [ ] Write filter unit assertions: empty URL => Supply, explicit demand/all honored, all removed only from API query, tab switch resets page while keeping filters. Add browser assertions for heading "Find your next business connection.", Post a requirement CTA, Search listings label, kind navigation/Back/Forward, pagination, real card metadata and no-photo/broken-image states. Run focused unit/UI tests and verify intended red failures.

  Assertions for `marketplace defaults and all-kind translation`:
  ```typescript
  expect(marketplaceQuery(new URLSearchParams()).kind).toBe('supply');
  const all = marketplaceQuery(new URLSearchParams('kind=all&q=boxes'));
  expect(all.kind).toBe('all');
  expect(new URLSearchParams(all.apiQuery).has('kind')).toBe(false);
  expect(new URLSearchParams(all.apiQuery).get('q')).toBe('boxes');
  ```
- [ ] Implement the reference composition with existing tokens/primitives: compact mobile introduction, wider desktop hero, row/stacked search/category/locality controls, kind navigation, 3/2/1 grid and delivery callout linking to existing routes. Keep All posts as an explicit link; use aria-current for navigation links rather than incomplete ARIA tab widgets.
- [ ] Render the controlled same-origin descriptor with a plain img and a localized documented lint exception if necessary; no optimizer/shared cache for private images. Use stable 16:9 cover space, meaningful alt and failed-image fallback. Show actual verified state, business/locality, quantity/unit and indicative price (including zero) or Price on request. Keep owner workspace state/visibility copy and existing detail/inquiry behavior.
- [ ] Run `npm run test:unit -- tests/marketplace-filters.spec.ts`, `npm run test:e2e:local -- marketplace.spec.ts design.spec.ts`, typecheck and lint. Check 320/390/768/1440 widths, readable long titles, keyboard focus, no overflow, fixed dock clearance and reduced motion. Keep screenshots ignored; compare composition to the supplied reference. Commit/push.

### Task 6: Owner selection, preview and recoverable save flow

**Files:** create frontend/src/components/features/marketplace/post-photo-field.tsx; modify frontend/src/components/features/marketplace/post-form.tsx, frontend/e2e/marketplace.spec.ts, frontend/e2e/marketplace-photos-auth.spec.ts, frontend/src/lib/api.ts only if client regression requires it.

**Interfaces:** `PostPhotoField({file, onFileChange, photo, busy, onRemove})` uses native file input and local object-URL preview with cleanup on change/unmount. PostForm owns selected file, saved MarketplacePost and distinct save/upload/removal progress; successful full save navigates to the existing detail route.

- [ ] Write browser cases: select valid photo/preview, reject obvious unsupported/oversize inputs with server validation still authoritative, successful save/upload, replacement/removal, and busy-state accessibility. On photo failure assert createPost called once; retry uses the saved ID/current photo version. On ambiguous create/network failure assert no automatic replay and useful guidance to check workspace.

  Assertions for `photo retry keeps the saved listing` (record create/upload routes, fail the first upload, then select Retry photo):
  ```typescript
  expect(createCalls).toBe(1);
  expect(uploadPostIds).toEqual([savedId, savedId]);
  await expect(page).toHaveURL(new RegExp(`/marketplace/${savedId}$`));
  ```
- [ ] Run `npm run test:e2e:local -- marketplace.spec.ts`; verify the new file/partial-save assertions fail for the missing controls.
- [ ] Implement the native field and form state. Save text first, retain returned ID immediately, then upload. A known saved post uses editPost for later text edits and a separate Retry photo action for failed upload. Keep the chosen file on recoverable failure; do not recreate the listing. Offer a link to the saved listing without a photo. File preview and server cover are distinct; replacement/remove use If-Match and stale conflicts require refresh rather than blind overwrite.
- [ ] Remove existing photo only through the explicit removal action; pending local selection can be cleared without deleting the saved cover. Preserve private default, business/kind immutability and current account behavior. Handle Demand preselection through the CTA query without overriding explicit existing values.
- [ ] Run affected fixture UI and real provider photo tests, typecheck/lint. Expected green with one created post after a failed-then-retried upload. Commit/push.

### Task 7: Complete verification, review and localhost handoff

**Files:** README.md, AGENTS.md, docs/TECH.md, docs/DESIGN.md, docs/ONBOARDING.md, docs/audits/2026-10-14-marketplace-photos-verification.md; plan checkboxes and ignored .superpowers/sdd/2026-10-14-marketplace-owner-photos/progress.md. Implementation files change here only for verified review fixes.

- [ ] Run `python -m compileall -q app`, `python -m pytest tests -q` with disposable PostgreSQL enabled, and root `python -m unittest scripts.test_local_smtp scripts.test_local_photos`. Record real results/skips, including schema preservation and concurrency evidence.
- [ ] Run frontend `npm run test:unit`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm audit --omit=dev`, full `npm run test:e2e:local`, then full `npm run test:auth:local` with real local Auth/Storage and disposable PostgreSQL. Never describe fixture tests as provider proof. Keep credential-bearing Auth captures off.
- [ ] Invoke superpowers:requesting-code-review and codex-security:security-diff-scan for the actual immutable change range. Native execution uses one fresh independent final reviewer; reconcile findings against evidence, apply meaningful red/green fixes for required issues, and repeat only affected checks unless fixes invalidate broader results. Retain honest development-only advisory limits and release gates.
- [ ] Apply rehearsed changes to the reviewed retained local target only after private backup/restore verification. Preserve Auth users/SMTP and app data, rebuild/start the final owned preview and check anonymous browsing/provider readiness without state-changing tests against retained data. Owner photo, privacy/revocation and account/workspace/trade/logistics regression are proven on the disposable real-provider preview from the preceding checks; do not claim personal-account testing. No personal password changes or unsolicited SMTP messages. Do not install deps beside the preview process.
- [ ] Update operational/user docs with exact photo limits, local setup/start/cleanup commands, actual recovery behavior and deferred deployment. Remove no unrelated artifacts; keep captures/logs/private references ignored.
- [ ] Commit/push final verified changes; verify branch/remote SHA, main unchanged, deployment guards false and Git status excluding unrelated output/. Report working localhost URL and any real unresolved verification gate. No public production claim or deployment.

## Self-review and execution checkpoint

Coverage: reference layout/accessibility/filter semantics are Tasks 5–6; owner
workflow/partial failure is Task 6; authorization/content limits are Tasks 1–3;
durable recovery/concurrency is Task 2; local provider/data preservation is Task 4;
real-provider and full-platform acceptance is Tasks 4/7. All five Review Focus
conditions have assigned failing checks. DTO names, version preconditions and
provider authority agree across backend, gateway and client tasks.

Plan review is pending. Preserve Native execution, then use
superpowers:executing-plans once the user confirms this plan captures the approved
specification. Do not start application edits or provider changes before that review.
