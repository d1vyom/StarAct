# Free hosting review — 14 October 2026

Status: research complete. The user chose to keep everything local until a production
backend budget is available. No hosting provider is selected or provisioned.

## Request and current constraints

The user requested the supplied marketplace layout, business-owner product photos,
preservation of the existing charcoal/green interface, and deployment with Supabase.
After the connected Vercel account was confirmed to use Hobby, the user requested a
free host that permits commercial use. No paid upgrade or purchase is authorized.

StarAct currently needs a Next.js 16 server (including cookie-based Auth and its
same-origin API gateway), a Python FastAPI server, and Supabase Postgres/Auth.
Owner photos will additionally require persistent object storage. Static-only
hosting cannot run this platform without changing its architecture.

The marketplace has no existing photo-upload subsystem. Its public post visibility,
business verification, current UUID ownership, and private account access rules must
remain authoritative for photos as well as listing text.

## Primary-source findings

| Option | Verified offer | Material constraint for StarAct |
| --- | --- | --- |
| Vercel Hobby | Free, personal/non-commercial use only | Excluded by the user's commercial-use requirement. |
| Netlify Free | Commercial projects explicitly permitted; Next.js SSR, App Router, route handlers supported; currently 300 credits/month | Suitable frontend candidate. Does not by itself provide the existing FastAPI server; projects pause when free credits are exhausted. |
| Render free web service | Python/container support, TLS, 750 instance hours/workspace/month | Sleeps after 15 minutes; wake-up takes about one minute. Its docs explicitly say not to use free instances for production. External DB/storage traffic can also trigger suspension. Suitable only as a clearly labeled preview candidate in this review. |
| Northflank Developer Sandbox | Two free services and always-on compute advertised | Requires a payment method for all plans. Its billing docs say the free tier should not be used for production applications. Not recommended as a production workaround. |
| Google Cloud Run free allowance | Recurring free compute/request allowance on a commercial cloud service | Requires a billing account; usage beyond allowances is billed. Registry, builds and internet egress have separate pricing. Not a guaranteed zero-cost alternative. |
| Oracle Always Free Compute | VM resources without a fixed trial expiry; current documentation lists 2 A1 OCPUs and 12 GB RAM total | Card verification, regional capacity shortages, no SLA, and idle-instance reclamation. Requires VM administration, HTTPS setup and account-specific order review. Commercial eligibility of the actual signup order has not been established here; not selected. |

Netlify's current documentation allows disabling its default hosting badge in
project settings, including where third-party branding is inappropriate. Preserve
StarAct's existing branding through that supported setting if Netlify is selected.

### Sources

- [Vercel Hobby](https://vercel.com/docs/plans/hobby)
- [Netlify commercial-use statement](https://www.netlify.com/guides/netlify-vs-vercel/)
- [Current Netlify pricing](https://www.netlify.com/pricing/)
- [Next.js on Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/)
- [Netlify hosting badge settings](https://docs.netlify.com/manage/projects/powered-by-netlify-badge/)
- [Render free-service limits and production guidance](https://render.com/docs/free)
- [Northflank pricing](https://northflank.com/pricing)
- [Northflank billing and free-tier restrictions](https://northflank.com/docs/v1/application/billing/pricing-on-northflank)
- [Cloud Run pricing](https://cloud.google.com/run/pricing)
- [Google Cloud free-tier billing requirements](https://docs.cloud.google.com/free/docs/free-cloud-features)
- [Oracle free-tier signup and limitations](https://www.oracle.com/cloud/free/faq/)
- [Current Oracle Always Free resource limits and reclamation policy](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)

## User decision and future options

On 14 October 2026, the user selected: "Keep everything local until a production
backend budget is available." This supersedes the earlier request to deploy now.
Continue marketplace/photo development and verification on localhost. Do not
create a public preview, restore or migrate hosted Supabase, provision hosting,
enable billing, or change either Vercel Git deployment guard for this work.

The following alternatives are retained as research for a future deployment
decision; they are not the current execution plan.

Use Netlify Free as the frontend candidate. Keep Supabase Postgres/Auth and add a
private Supabase Storage bucket for owner-uploaded photos. For a strictly free
public preview, evaluate one Render free FastAPI service, with its sleep and
suspension limits disclosed. Do not describe that arrangement as a dependable
production launch. Render's documentation is a substantive release constraint,
not an uptime issue that can be solved by adding artificial keep-alive traffic.

For a real-user production launch, select and authorize a suitable backend plan
or a billing-enabled free-allowance service separately. Cloud Run is an alternative
to evaluate, not a commitment to a zero bill. No provider with reliable, unlimited
free production hosting was verified in this review.

Production deployment is deferred. Marketplace/photo work will be specified and
verified locally, using local PostgreSQL and local Supabase Auth/Storage.

## Proposed marketplace and photo scope

This is an approach proposal, not an implementation specification:

- Preserve shared navigation, the fixed mobile dock, green/charcoal tokens,
  interface typography and the wordmark.
- Match the reference's marketplace composition: prominent introduction and
  requirement action, search/category/locality controls, Supply/Demand tabs,
  image-led cards, and a local-delivery callout. Three desktop columns collapse
  to one on narrow phones; tablet layout remains readable.
- Show actual listing/business data and verification status. Owner photos only
  for product cards; existing listings without photos receive an honest neutral
  placeholder. No illustrative reference businesses or product photos are seeded.
- Add one optional cover photo per listing, with owner preview, replacement and
  removal. Preserve saved listing identity if a subsequent upload fails so retry
  cannot create a duplicate listing.
- Prefer bounded server-mediated uploads through the existing protected gateway
  and FastAPI authorization. Decode and normalize supported raster files, strip
  metadata, enforce byte/pixel limits, and store immutable object names in a
  private bucket. Do not accept SVGs or arbitrary image URLs.
- Reuse post visibility/current ownership checks for photo access. Keep storage
  authority on the server. Plan failure cleanup and concurrent replacement
  explicitly; never hold database locks across storage HTTP calls.

## Required specification and deployment checks

Before implementation, finish the Superpowers architectural design/specification
and plan reviews required by AGENTS.md. Define upload limits against the selected
frontend host's actual request envelope, including multipart/base64 overhead.
Netlify function compatibility and request limits must be rehearsed rather than
assumed from a local Next.js build.

The current gateway has a 15-second upstream timeout. A sleeping Render backend
can exceed it. A preview needs honest loading/retry behavior within the selected
frontend function duration, without automatically replaying non-idempotent writes.
Likewise, the existing 5 MiB admin import must be tested against hosting request
limits; reducing it silently is not acceptable.

Hosted Supabase was observed inactive during read-only discovery. Before any
hosted migration, explicitly review the StarAct target, take a restorable backup,
and rehearse Alembic upgrades against disposable local data. Preserve historical
records and explicitly assigned ownership; do not infer owners from email/phone
or migrate local test identities into production.

Before launch, verify hosted SMTP/Brevo delivery, confirmation/recovery redirects,
disabled Google provider, UUID ownership, private data isolation, photo storage,
trade/order/logistics flows, responsive accessibility and production dependencies.
Use Alembic only for schema changes. Do not expose database/service-role/SMTP
secrets, private references or account-bearing screenshots in Git or logs.

No external project was created, no hosted data or provider configuration was
changed, and no deployment was made during this review. Both existing Vercel Git
deployment guards remain false. This document does not approve a paid plan.
