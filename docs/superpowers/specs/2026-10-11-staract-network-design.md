# StarAct local business network — proposed rebuild specification

Date: 2026-10-11. Status: written specification awaiting user review.
Baseline: `8c4eaac`; audit: `docs/audits/2026-10-11-baseline.md`.
This document defines the proposed behavior and milestone order. The detailed TDD
implementation plan follows written-spec approval under the requested Superpowers workflow.

## 1. Intent and accepted decisions

StarAct connects Meerut businesses, supply, demand and local delivery in one network:

`Business A -> supply/demand -> Business B -> local transporter -> delivery`.

The user explicitly selected all business categories in Meerut and keeping Supabase
Postgres with Supabase Auth. These supersede older paper-only project instructions.
Paper and packaging remain supported categories and existing records remain intact.
The requested palette is navy, graphite, gray, silver, ice blue and warm white. Private
references inform composition and material treatment; they will not be copied or published.
Every completed milestone is committed and pushed to a `codex/` Git branch. Localhost
must be ready before deployment, and Vercel deployment requires separate permission.

Proposed defaults for review: Google sign-in plus email/password; one owner per business
in this release; one account may own multiple businesses and vehicles. Private inquiry
threads support negotiation without real-time sockets. Public listings require team
verification. Account confirmation alone never produces a verified-business badge.

## 2. Approach and trade-offs

**Recommended: incremental rebuild on the existing stack.** Retain Next.js App Router,
React, Tailwind, FastAPI, SQLModel, Alembic and Supabase Postgres. Add managed identity,
explicit ownership and lifecycle controls first, then redesign the shared system and
complete marketplace/logistics journeys. This preserves the working matching/import
flows and avoids unnecessary infrastructure or a database migration to another vendor.

**Alternative: UI-only refresh.** Fastest visually, but would leave missing supply,
negotiation and transporter actions, plus existing ownership vulnerabilities. It does
not meet the requested ecosystem.

**Alternative: rewrite on a new backend/database.** Offers a blank slate, but increases
data migration, integration and regression work without a demonstrated need. Neon was
considered for free-tier capacity; the user's simpler Supabase migration takes priority.

Do not add payments, GST verification APIs, paid phone SMS, multiple cities, live GPS,
microservices, Redis/Celery or a new component framework as prerequisites for this release.

## 3. Authentication and free usage

Use Supabase Auth for identity and session lifecycle. Google OAuth is the primary
low-friction option; confirmed email/password, password reset and sign-out are available.
Phone is a validated business contact field, never an ownership key or administrator role.

Supabase Free currently provides unlimited total registered users, 50,000 monthly active
users and 500 MB of database storage. These are different limits; registration capacity
also depends on application record size and abuse controls. Free pricing is not a promise
of unlimited active users or email delivery. The default email sender is limited to team
recipients and two messages/hour: custom SMTP is required before public email registration.
Google sign-in requires provider configuration and authorized callback URLs.

Browser identity uses Next server auth handlers and HTTP-only session cookies, with
SameSite=Lax and Secure in production. Server-managed PKCE handles OAuth callback and
safe relative return paths. A small same-origin API gateway forwards only explicitly
allowed StarAct paths/methods to one configured FastAPI origin; it cannot fetch arbitrary
URLs. Mutating cookie-authenticated requests validate Origin and use CSRF protection.
Refresh and logout remain server operations; bearer tokens are not kept in sessionStorage.

FastAPI independently validates Supabase access tokens: allowed signing algorithm,
issuer, audience, expiry and UUID subject, with bounded JWKS caching and key rotation.
The backend derives owner identity from the verified token, ignoring submitted owner IDs.
Do not embed service-role credentials in the frontend. Supabase Auth manages credentials;
application tables remain behind FastAPI, with appropriate database grants/RLS preventing
unintended direct browser access. Existing admin-token routes remain a separate explicit
team boundary, with token handling moved to server-only administration where feasible.

Retire custom OTP and phone-session endpoints after cutover. Preserve historical records
with nullable owner IDs; legacy/imported records require administrator-assisted owner
assignment after identity review. Never attach an account merely because its phone matches.
Migrations are additive and reviewed; no live schema/data mutation before a backup and
an explicitly selected migration target. Local auth tests use an isolated Supabase Auth
environment or clearly injected test dependencies; no runtime public test-auth bypass.

## 4. Business network and onboarding

Unify buying and selling under a business profile with capabilities buy, sell or both.
Preserve existing buyer/supplier records through a compatibility mapping. Registration
collects name, category, offerings/services, contact phone, Meerut locality, address and
optional GST identifier. Latitude/longitude are optional, range-validated and privately
controlled. Do not invent nearby distances when coordinates are missing.

A canonical backend category registry covers paper/packaging, construction, industrial
supplies, food wholesale, textiles, electronics, agriculture, printing, business services
and other. Existing paper-category keys remain valid. Unknown legacy keys display as
safe text; new writes use validated keys. Category labels use own-property-safe lookup.
City stays Meerut; locality filters provide useful discovery without a paid maps service.

Owners can edit their own profiles, see review status, and manage offerings. Material
identity changes reset verification for team review. Only verified profiles appear in
public discovery. Public responses expose intentionally published contact/locality and
offerings; precise delivery addresses, GST submissions and private account data stay private.
Every registration can access its private setup workspace while awaiting verification.

Transporter onboarding collects owner identity, name, phone, vehicle type and Meerut
service area. Preserve existing vehicle types/fares. Only team-verified available vehicles
are requestable. Business and transporter roles may coexist on one account.

## 5. Supply, demand and negotiation

Extend the existing RFQ storage into marketplace posts using additive fields: kind
(supply/demand), business owner, title, visibility, locality, quantity/unit, optional
indicative price, availability and open/closed state. Keep the `rfq` table and existing
RFQ URLs during compatibility; avoid a second duplicate demand subsystem. New APIs and
UI call the concept a marketplace post. Existing RFQs migrate as private demand records.
Legacy matching status remains separate from a post's open/closed availability.

Verified business owners can publish supply or demand. Public board shows only explicitly
public, open posts belonging to currently verified businesses. Private demands can use
existing supplier matching. Demand matching considers category/description and current
verified seller capability; current verification is rechecked when results are read.
Start with existing local matching; external embeddings remain optional and off by default.

A verified business can start an inquiry about a post. A private thread belongs to the
two participating businesses, with text messages and an optional proposed amount/quantity.
Server derives authorship. Threads paginate and refresh normally; do not add WebSockets.
Only participants/admin can read messages or proposals. No attachment upload in this release.

To confirm a demand order, its owner selects a verified supplying business after negotiation.
To order from a supply post, the buyer confirms the agreed quantity/details; the server
creates a linked private demand record and order atomically, referencing the supply source.
Negotiation prices are records of agreement, not platform payments. Self-orders are rejected.
Posts can support separate buyers; each private demand has at most one active order.

## 6. Orders and local logistics

Order lifecycle: confirmed -> accepted -> in_transit -> delivered. Supplier may decline
before dispatch; buyer may cancel before pickup. Declined/cancelled demand can be reopened
for another supplier. Every read/write checks buyer/supplier ownership and action role.
Remove the generic any-session status bypass; admin overrides require admin authority
and an audit reason. States, timestamps and actor checks are server-owned.

After supplier acceptance, buyer or supplier may request delivery from a verified local
vehicle. Booking lifecycle: requested -> accepted -> picked_up -> delivered; the assigned
transporter may decline before pickup, and the requesting participant may cancel before
pickup. A declined/cancelled booking permits a new request. Pickup advances the order
to in_transit; creating a request alone does not claim dispatch. Transporter delivery
updates booking/order atomically and records actor/time; business participants can see
the result and raise an issue through the team contact. No fabricated proof-of-delivery claim.

Only the assigned transporter sees the full job addresses and may accept/pick up/deliver.
Requesting businesses see status and their order's delivery details. Public fleet cards
show vehicle/service area, never job addresses. A database constraint enforces one active
booking per order; transactions and conflict responses prevent concurrent double dispatch.

Fare uses the existing per-vehicle rates and user-confirmed distance, clearly labeled as
an estimate until agreed. Server quotes are authoritative. Store money as Decimal/numeric
or integer paise, with an explicit rounding policy. Commission is calculated only from
transport fare; never from trade value. UI reads the configured commission/quote from
the server instead of duplicating 10%. No automatic route/GPS claims or payment collection.

## 7. Routes and navigation

| Route | Purpose |
|---|---|
| `/` | Explain local network, supply/demand and delivery; direct next actions |
| `/directory` | Search/filter verified Meerut businesses |
| `/businesses/[id]` | Public verified profile and current public posts |
| `/marketplace` | Supply/demand board, category/locality filters, posting action |
| `/marketplace/[id]` | Safe public post detail and sign-in-aware inquiry action |
| `/logistics` | Verified local vehicles, service explanation and registration |
| `/sign-in`, `/register` | Managed identity, then business/transporter setup |
| `/workspace` | Owned profiles, posts, inquiries, purchases/sales and activity |
| `/transport` | Owned vehicles, delivery requests, active jobs and history |
| `/orders/[id]` | Participant-only order timeline, actions and logistics request |
| `/admin` | Token-gated verification, owner assignment, imports and oversight |

Retain existing `/rfq` and match links as authenticated demand adapters; redirect `/supplier`
to the relevant workspace view. Preserve route compatibility without preserving anonymous
access to private data. Header: Network, Marketplace, Logistics, How it works; account
actions become Workspace/Sign out after login. Admin stays out of public navigation.
Mobile drawer supports focus management, Escape and accessible names.

## 8. Visual design

Create an original business-network identity using the references' generous scale,
rounded framing, restrained translucent navigation and strong dark/light contrast.
The home hero uses an oversized editorial headline, concise Meerut positioning, two
clear CTAs and an original abstract business-to-delivery illustration. Suggested headline:
**Local connections. Real momentum.** Avoid travel imagery, invented testimonials,
fabricated network counts and empty decorative dashboards presented as real activity.

| Token | Value | Role |
|---|---|---|
| Ink | `#071629` | Brand, hero, main actions, dark foundation |
| Graphite | `#1f2933` | Strong text/secondary dark surfaces |
| Gray | `#6b7280` | Secondary text, adjusted where contrast requires |
| Silver | `#d1d5db` | Borders and quiet dividers |
| Ice | `#eaf4ff` | Light blue panels and selected states |
| Warm white | `#f7f7f2` | Default page canvas |
| White | `#ffffff` | Form/card surfaces |
| Blue | `#2563eb` | Restrained focus, links and active navigation |

Use semantic success/warning/error colors only for state. Light mode remains default;
dark mode uses ink surfaces, layered graphite and readable ice text. Glass appears on
navigation and selected hero panels with opaque fallbacks. Forms, tables and key body
copy keep solid, high-contrast backgrounds. Never rely on transparency for hierarchy.

Use one properly loaded type family (Inter), deliberate variable weights and tracking:
hero 56-88px desktop/40-48px mobile, section titles 32-48px, body 16-18px, useful metadata
14px. Maintain an 8px spacing rhythm, max content width around 1280px, 16-24px card radii
and 44px minimum interactive targets. Replace repeated generic cards with clear section
hierarchy, category strips, purposeful lists and a connected workflow illustration.

Reuse Button, Card, Field, Badge and feedback primitives. Add consistent loading, empty,
error, success, not-found and unauthenticated states. Lists paginate; filters survive
navigation via URL parameters. Prefer subtle CSS transitions and existing lucide icons.
Respect reduced motion, keyboard navigation, focus visibility and WCAG AA text contrast.

## 9. Architecture, data and operational cleanup

Keep route files focused on composition. Organize cohesive features for auth, business,
marketplace, inquiries, orders, logistics and admin; reuse the small UI/layout library.
FastAPI routers handle schemas/dependencies, services handle authorization/lifecycle
rules, SQLModel remains the schema source, and Alembic owns reviewed changes. Do not
add repositories/interfaces merely to wrap one database query.

Add indexed owner UUIDs to owned entities and explicit business participant references
to orders/threads. Backfill from trusted admin mappings only. Add query indexes for
verification/category/locality, post visibility/status and participant/job timelines.
Public list APIs validate filters and limit page size (default 20, maximum 100). Workspaces
filter in SQL by owner; serializers batch related reads. Enforce active-order/booking
uniqueness in PostgreSQL, with tested isolated SQLite equivalents where practical.

Admission controls bound new posts, inquiries and matching work per authenticated user.
Validate field lengths, enum values, Indian contact phones, locality and coordinate ranges.
Imports require admin, cap upload size/rows, run in background, expose job status and use
row savepoints/idempotent keys. Background tasks report failure/retry state without an
unbounded retry loop. Do not add a durable queue until workload demonstrates the need.

Execute the audit's cleanup inventory before feature expansion: consolidate stale docs,
remove proven dead consumers, fix dangerous test/cleanup destination selection, share
pooler-safe migration configuration and update the source-map-js dependency deliberately.
Preserve environment files, data and migration history. Keep generated screenshots, test
records and logs outside Git. Update README, AGENTS, PRD, TECH, DESIGN and ONBOARDING
as each milestone changes actual behavior; distinguish proposed behavior from shipped flows.

## 10. Verification and completion criteria

Follow red/green TDD for authentication, permissions, lifecycle and data behavior. Required
regressions include all eleven baseline security findings, expired/forged/wrong-issuer
tokens, user A accessing user B's business/order/thread/job, client-submitted owner IDs,
revoked verification, inherited category keys, duplicate/concurrent bookings, invalid
transitions, background import failures and transport-only commission rounding.

Verify fresh and existing-schema Alembic upgrades against disposable PostgreSQL, not just
SQLite. Managed-auth integration checks cover Google callback, confirmed email/password,
reset, refresh, sign-out and protected route behavior. Provider-dependent steps remain
explicitly unverified until the actual isolated/project configuration is available.

Execute backend compile/tests, frontend typecheck/lint/build and Playwright light/dark/mobile
journeys: register -> business setup -> admin verification -> supply/demand -> inquiry ->
order -> supplier acceptance -> delivery request -> transporter accept/pickup/deliver.
Test empty data, loading/errors, keyboard/mobile navigation and both themes with actual
screenshots. Use temporary accounts/databases with an explicit non-production guard and
cleanup. No fake production seeds. Finish with security diff review and a clean Git tree.

Localhost readiness means both servers boot from documented commands, required configuration
is explained, migrations/checks pass, working URLs are shared and any provider limitation is
clearly stated. A pretty UI with mocked authentication is not considered complete.

## 11. Milestone order and handoff

1. **Baseline/specification:** completed source audit, current tests, this design for review.
2. **Cleanup and safety:** remove proven waste, fix test/cleanup targeting, update dependency,
   establish failing security/ownership regressions; preserve existing flows.
3. **Identity and data:** Supabase Auth, server sessions/gateway, owner schema/migrations,
   participant authorization and legacy-owner administration.
4. **Design foundation:** palette/type/spacing/components, header/footer, home, auth/onboarding,
   theme consistency and responsive states.
5. **Business marketplace:** category registry, network/profile, supply/demand, private inquiry
   threads and unified business workspace.
6. **Order and delivery:** accepted trade, server fare quote, booking uniqueness, transporter
   acceptance/pickup/delivery and participant timelines.
7. **Release verification:** migration rehearsal, complete local journeys, screenshots,
   security review, docs and pushed commits. Deployment stays disabled.

After written-spec approval, the Superpowers writing-plans step turns these milestones
into file-specific TDD tasks and an execution handoff. The user then reviews the written
implementation plan and selects the execution method. No application build starts before
that gate unless the user explicitly changes this requested workflow.

## 12. Configuration dependencies and sources

Use the existing Supabase project rather than creating another project without need.
Implementation needs its public project URL/publishable key, configured JWT signing
method, localhost callback allowlist, Google provider setup and custom SMTP for public
email delivery. Reuse connected tools or local environment; do not request secrets in chat.
Local managed-auth integration also needs a disposable test project or supported local
Supabase runtime. Provider setup is a concrete dependency, not a reason to simulate login.

Research checked 2026-10-11:

- [Supabase pricing](https://supabase.com/pricing): registered users, MAU and database limits.
- [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp): default sender restrictions.
- [Supabase email auth](https://supabase.com/docs/guides/auth/auth-email): email flows.
- [Neon free plan](https://neon.com/blog/neon-free-plan-1-gb-per-project): alternative capacity considered.
- [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration):
  `git.deploymentEnabled=false` disables automatic Git deployments. Guards exist at root
  and frontend to cover either configured project root; manual deploy still requires permission.
- [21st.dev](https://21st.dev/) and [Refero styles](https://styles.refero.design/): gallery
  context for hierarchy/materials; use original components in StarAct's tokens.
