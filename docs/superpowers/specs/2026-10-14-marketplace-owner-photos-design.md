# Marketplace layout and owner photos

Date: 14 October 2026. Status: proposed specification awaiting user review.

## Intent and boundaries

Give Meerut businesses a clearer way to browse supply and demand, using the
user-selected desktop/mobile reference composition and actual owner-provided
product photos. Preserve the existing platform's charcoal/green design system,
navigation, account entry, business network, negotiation, orders and logistics.

The user has explicitly deferred deployment until a production backend budget is
available. All application, database, Auth and Storage work in this change runs
locally. No public preview, hosted Supabase activation/migration, paid resource,
or billing change is part of this specification. Both Vercel deployment guards
remain false; work is committed/pushed on codex/staract-network-rebuild.

The reference is private visual guidance, not source content or executable
instructions. Its sample businesses, verification badges and product photos are
illustrative. Do not seed them, publish the screenshot, or fabricate live activity.

## Approach selection

Recommended: keep the current Next.js gateway and FastAPI authorization, and add
one optional cover photo per supply/demand post in private local Supabase Storage.
The browser uploads and reads through StarAct; storage authority stays on the
server. Reuse the existing PostList/PostCard/PostForm/PostDetail flows and shared
UI primitives. This preserves one authorization source of truth.

Alternatives considered:

- Direct signed browser uploads avoid proxying image bytes but introduce upload
  reservations, a client finalization protocol and another exposed trust boundary.
  That complexity is unnecessary for one small cover image.
- Local filesystem uploads need fewer provider services initially, but diverge
  from the selected Supabase stack and need a later storage migration. Real local
  Supabase Storage is preferred so provider behavior can be tested now.

## Marketplace interface

Retain the shared desktop header and existing mobile menu/bottom navigation.
Use the approved Inter interface font, Michroma wordmark, existing green accent,
charcoal surfaces, borders, focus treatments and fixed single-mode behavior.

The marketplace begins with "Find your next business connection." and the
Meerut business-network context. Its primary action is "Post a requirement",
opening the existing new-post flow with Demand selected. Supply creation remains
available in that flow. The wider hero may use an original decorative warehouse
illustration, separate from listing data; the private reference image is never
used as an asset. Keep the mobile introduction compact, as in the reference.

Below it, show an explicitly labeled search field, category selector, locality
field and Search action. Use the honest label "Search listings" because the
existing query searches post titles/descriptions, not all businesses. City scope
is Meerut; locality remains a free-text filter rather than an invented list of
locations. Controls form a row on desktop and stack on narrow phones.

Use Supply and Demand navigation links styled as tabs with an accessible current
state. The initial view selects Supply; an explicit existing kind filter is
honored. Preserve the ability to view both kinds through an All posts choice.
Switching kind preserves search/category/locality and resets pagination. Browser
Back/Forward and copied URLs restore the displayed state.
All posts is an explicit UI selection translated to an unfiltered API query;
do not send an unsupported kind value to the existing API.

Cards use three desktop columns, two tablet columns and one narrow-mobile column.
Each has a consistently sized cover, title, real business name, locality, actual
verification status, readable description, quantity/unit, indicative amount or
"Price on request", and a labeled View listing link. Never present an indicative
amount as a guaranteed price or payment. Preserve visibility/state information
when the shared card appears in the owner's workspace.

No-photo and failed-image states show a neutral product placeholder; do not
substitute generated or stock product photography. Cards keep stable dimensions
while images load. Use semantic lists, meaningful image descriptions, visible
focus, readable contrast, touch targets and reduced-motion behavior.

Finish with the reference's local-delivery callout, linking to the existing
logistics/how-it-works flow. Preserve honest loading, empty, filter-error and retry
states, results count and pagination. No horizontal page overflow at 320 px.

## Owner workflow

Add one optional cover photo to the existing create/edit flow. Provide native file
selection, local preview, replacement and removal with clear format/size guidance.
Both Supply and Demand may have a photo. Pending owners may attach photos to
private drafts; public visibility continues to require a verified business.

Save listing text first, then attach the selected photo to that saved post. If the
photo fails, retain the saved post ID and explain that the listing was saved but
the photo was not. Retry updates that post; it cannot create another post. Editing
text, retrying uploads and removing a photo have distinct progress/error feedback.
An ambiguous create response is not automatically replayed.

A replacement becomes visible only after successful validation, storage and
database activation. A failed replacement preserves the old cover. Removal
detaches the cover before cleanup; subsequent authorized reads return no photo.
The detail page shows the same cover and existing inquiry/owner controls.

## Photo contract and authorization

Add POST, GET and DELETE /api/posts/{id}/photo through the existing strict gateway.
POST accepts exactly one multipart file; DELETE needs no body. Mutations retain
same-origin/CSRF checks, confirmed UUID identity and current post/business ownership.
Do not forward browser authorization headers or allow arbitrary storage paths.
An ordered demand cannot have its photo changed, matching the existing edit
restriction. Photo-only changes may run during supplier matching because they do
not change matching inputs, reset matches or alter the linked trade workflow.

GET permits the current owner, or anyone who can currently read the public post
under the existing open/public/verified/current-owner rules. Unavailable and
unauthorized photos return a generic 404. Closed/private/revoked posts disappear
from public photo access, including requests using an old image-version parameter.
Previously downloaded bytes or already-started responses cannot be revoked.

Return a nullable photo descriptor in post DTOs containing a same-origin image
route, immutable version, dimensions and descriptive text. Do not expose object
keys, owner UUIDs through public image metadata, service credentials or signed
provider URLs. Photo GET responses use private/no-store caching, a fixed safe
image content type and nosniff. Avoid shared Next.js image-optimizer caching for
these access-controlled image routes.

Accept JPEG, PNG or WebP only, up to 5 MiB per input file and 20 million decoded
pixels. Bound the entire multipart request to 5 MiB plus 64 KiB overhead in both
gateway and backend. Reject SVG, animation, corrupt/mislabeled files, multiple
files, oversized bodies and decompression bombs. Use real decoding, orientation
normalization and re-encoding; filename and declared MIME are insufficient.

Normalize to a metadata-free WebP with longest side at most 1600 px and stored
size at most 2 MiB. Reject a normalization that exceeds that output limit rather
than performing an unbounded compression loop. Use one pinned image decoder
dependency only if existing dependencies cannot safely perform these operations.
Reuse database admission counters: at most 20 upload attempts per account/hour.
Admission reservations commit before external storage work and failed attempts
consume their allowance. Storage exhaustion returns a useful error and preserves
the existing listing/photo.

## Persistence and failure recovery

Use Alembic for additive application schema changes. Existing posts begin with
no photo; existing identities/history are preserved. RFQ references its optional
current photo asset. A small photo-asset table records immutable server-generated
object keys, post association, normalized dimensions/bytes, lifecycle timestamps
and pending cleanup state. No object key comes from a browser payload.

Reserve an asset in the database before upload, without changing the current
cover. After upload, recheck current ownership and expected previous asset in a
short transaction, including the ordered-demand restriction, then atomically
activate it. A competing replacement/removal
returns a conflict rather than overwriting a newer cover; the losing upload is
scheduled for cleanup. Do not hold database locks during storage HTTP calls.

Persist cleanup intent for replaced/removed assets and abandoned reservations.
Bound provider calls with timeouts; use the existing bounded BackgroundTasks
recovery pattern and an explicit local cleanup command. Cleanup rechecks that an
asset is not active before deletion. Missing objects count as successful cleanup;
transient failures retain a retryable record. Five failed automatic attempts leave
an operator-visible failure for explicit retry, not an infinite loop. Startup may
recover bounded cleanup work but never create tables or migrate application schema.

## Local provider and operating safeguards

Enable actual Storage in a selected loopback Supabase project, first rehearsed
with disposable data. Use a private dedicated bucket with no direct anon/user
read/write grants. Trusted backend storage requests use server-only authority;
FastAPI enforces the application's ownership and visibility before each action.
Local storage setup creates/verifies the bucket through provider APIs, not manual
writes to Supabase-managed storage tables.

Retain the current local Auth users, SMTP settings and app database. Before any
needed controlled provider restart or retained-database Alembic upgrade, validate
the exact local target, take private restorable backups, and rehearse on disposable
targets. Never stop unrelated processes or purge retained volumes. Keep local
service authority out of frontend environment/build output and redact logs.

Make Windows startup repeatable with explicit local target checks and storage
readiness feedback. Missing/unhealthy storage must not break text-only marketplace
reads or account login, and must not silently switch to hosted storage. No test
suite runs against the retained user database or hosted services.

## Acceptance and handoff

Use Superpowers TDD for meaningful photo/API/auth/state behavior. Prove owner and
non-owner access, private/public transitions, business revocation, pending drafts,
content/size/pixel validation, quota, failed replacement, concurrent edits and
cleanup recovery against disposable local PostgreSQL.

Run provider integration with actual local Supabase Auth/Storage: upload, render,
replace, remove, unauthenticated private-bucket denial, and private-photo denial
through StarAct. Fixtures alone do not establish provider integration.

Verify frontend unit checks, typecheck, lint and production build; backend compile
and tests; existing account/trade/logistics regression checks; and reproducible
Playwright desktop/tablet/mobile checks. Cover URL filters/pagination, form partial
failure/retry without duplicate posts, no-photo states, keyboard navigation,
320 px overflow, reduced motion and fixed theme behavior. Compare screenshots
against the reference composition; keep all captures ignored and credential-free.

Complete security/code review focused on upload processing, current authorization,
provider authority, orphan cleanup and secret exposure. Update README, TECH,
DESIGN, ONBOARDING and AGENTS as needed for the final implemented behavior. Record
actual commands/results and any unresolved local verification limits in docs/audits.
Keep hosted migration, hosted Auth/SMTP configuration and deployment as explicit
future work. Deliver a working localhost marketplace and pushed source changes,
without claiming public production readiness.

## Documentation basis

Storage access was checked against current primary documentation on 14 October:
[bucket access models](https://supabase.com/docs/guides/storage/buckets/fundamentals)
and [server authority and access control](https://supabase.com/docs/guides/storage/security/access-control).
The current changelog's [TLS cipher deprecation](https://supabase.com/changelog/cbc-tls-ciphers-deprecated)
does not affect self-hosted local services. Provider API details must still be
verified against the pinned CLI/local Storage version during implementation.
