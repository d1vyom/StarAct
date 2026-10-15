# Free deployment options for StarAct — 15 October 2026

Research only, covering both card-free and card/billing-account routes as requested.
No resources, accounts, deployments, migrations or paid upgrades were created.
This document does not supersede the local-only deployment boundary. Prices and
account eligibility must be checked again before provisioning. These are the
practical hosting families relevant to the current repository, not a claim to
enumerate every provider worldwide.

## Recommendation

Best candidate for preserving the application: one Oracle Always Free VM for
Next.js and FastAPI, a private managed Supabase database/Auth/Storage project,
Brevo SMTP, and a free DNS subdomain with HTTPS. Prefer an available Indian home
region, then measure actual latency. Keep the backend loopback-only behind the
same frontend gateway. This avoids an edge-runtime rewrite and serverless upload
limits. This is an architectural recommendation, not a completed compatibility,
capacity or availability test. It suits a limited early launch; no free option
establishes guaranteed uptime or unlimited usage.

Oracle currently documents 1,500 A1 OCPU-hours and 9,000 GB-hours monthly,
equivalent to **2 OCPUs/12 GB**, with 200 GB combined boot/block storage and
10 TB outbound transfer. Older 4 OCPU/24 GB tutorials are not the current
Always Free tenancy entitlement. Free capacity can be unavailable and idle VMs
can be reclaimed. Review live Console labels/quotas before creating anything.
[Oracle resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm).

Card verification is required and can create a temporary authorization hold.
Do not enable Pay As You Go or use trial-only shapes to obtain a supposedly
permanent free server. Always Free continues after the trial without an upgrade;
there is no free-tier SLA.
[Oracle FAQ](https://www.oracle.com/cloud/free/faq/),
[trial versus Always Free](https://www.oracle.com/cloud/free/).

## Routes without a required paid subscription

| Route | Current evidence | Assessment for StarAct |
| --- | --- | --- |
| Netlify Free frontend + Northflank Sandbox backend + Supabase/Brevo | Netlify permits commercial projects and supports Next.js SSR. Sandbox has two always-on services, but its docs advise against production. | Useful evaluation/pilot candidate, not a dependable production recommendation. Photo upload adaptation is required; see below. |
| Netlify frontend + Render Free backend | Backend sleeps after 15 idle minutes and wakes in about a minute; vendor advises against production. | Preview/pilot with explicit cold-start expectations. Use Supabase, not Render's expiring free Postgres. |
| Railway Free backend + a free frontend | Ongoing $1 monthly resource credit, distinct from the one-time trial. | Not a guaranteed always-on backend budget. Requires measured usage and acceptable suspension/sleep behavior. |
| Cloudflare Workers + Supabase services | Workers Free: 100,000 requests/day and 10ms CPU per invocation. Current docs support Next.js migration paths and Python/FastAPI. | Requires compatibility and CPU/bundle testing; cannot assume current psycopg/Pillow/background-job behavior is portable. A substantial adaptation may be necessary. |
| AWS Free account plan | Most new customers can sign up without a payment method, but verification can require one; account plan lasts up to six months or credit exhaustion. | Temporary runway, not an indefinite free deployment. Service-specific always-free allowances are a separate concept. |
| Existing personal/business server | Reuse already-owned hardware, reachable networking and a free DNS name. | No cloud hosting fee, but power, ISP access, hardware, patching and backups still cost resources. Availability depends on that equipment staying on. |

Sources: [Netlify commercial use](https://www.netlify.com/blog/introducing-netlify-free-plan/),
[Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/),
[Northflank Sandbox](https://northflank.com/docs/v1/application/billing/pricing-on-northflank),
[Northflank included services](https://northflank.com/pricing),
[Render Free](https://render.com/docs/free),
[Koyeb Free](https://www.koyeb.com/docs/reference/instances),
[Railway plans](https://docs.railway.com/pricing/plans),
[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Workers Next.js](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/),
[Workers Python](https://developers.cloudflare.com/workers/languages/python/),
[AWS account-plan FAQ](https://aws.amazon.com/free/free-tier-faqs/).

Netlify Free has a 300-credit monthly hard cap; projects pause when exhausted.
Compute, requests, bandwidth and production deployments share this budget.
[Pricing](https://www.netlify.com/pricing/),
[credit units](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/).

Card-free eligibility is separate from free compute. Netlify and Railway
explicitly advertise no-card Free signup; AWS says this applies to most new
customers, with possible identity-verification exceptions. Northflank's free
compute is confirmed, but card-free account eligibility was not established by
the reviewed pricing page. Do not promise it without inspecting signup.
[Netlify signup](https://www.netlify.com/blog/introducing-netlify-free-plan/),
[Railway signup](https://railway.com/pricing).

## Card/billing-account alternatives

| Route | What can be free | Material tradeoff |
| --- | --- | --- |
| Oracle VM + managed Supabase + Brevo | Current application runtimes within Always Free quotas | Best current-code candidate; VM eligibility/capacity, reclamation and server administration remain. |
| Oracle VM hosting the entire stack | Next.js, FastAPI and a properly operated self-hosted Supabase stack within VM quotas | More storage/control, but much greater Auth/database/backup/upgrade responsibility and one failure domain. Never expose the development Supabase CLI stack as production. |
| Google Cloud Run + Supabase/Brevo | Request-based compute grant based on Tier-1 pricing: 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests/month | Active billing account; network, registry/build and excess usage can cost money. Review background jobs before scale-to-zero. Not a strict zero-charge promise. |
| Azure Container Apps + Supabase/Brevo | Consumption grant: 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests/month | Azure subscription; extra resources/overages and nonzero minimum replicas can incur charges. Review job recovery/scaling. |
| Koyeb Free backend + a frontend | One 512 MB/0.1 vCPU instance in Frankfurt or Washington, sleeping after one idle hour | Preview only per provider guidance. Pricing FAQ requires card verification, describes a $29 authorization hold and prorated billing for the selected plan; do not assume the default Pro signup is free. |
| Startup credits | Eligible commercial startups may obtain Google Start or AWS Activate promotional credits | Application/eligibility required; credit-funded hosting is temporary. AWS Activate requires a Paid Tier account. No upgrade is authorized here. |

Sources: [Cloud Run pricing](https://cloud.google.com/run/pricing),
[Google billing requirements](https://docs.cloud.google.com/free/docs/free-cloud-features),
[Cloud Run CPU/billing lifecycle](https://docs.cloud.google.com/run/docs/configuring/billing-settings),
[Azure billing](https://learn.microsoft.com/en-us/azure/container-apps/billing),
[Koyeb signup/billing](https://www.koyeb.com/docs/faqs/pricing),
[Google startup eligibility](https://cloud.google.com/startup/pre-funded),
[AWS Activate eligibility](https://aws.amazon.com/startups/credits?lang=en-US).

Google now offers spend-cap budgets for eligible services including Cloud Run.
They are not an absolute ₹0 guarantee: enforcement can lag, in-flight usage and
fixed charges can continue, and unrelated services are outside that cap.
Alerts-only budgets do not cap spending.
[Current spend-cap documentation](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps),
[budget alerts](https://docs.cloud.google.com/billing/docs/how-to/budgets).

## Repository-specific compatibility and capacity

- StarAct uses Next.js server routes/HTTP-only cookies and a server gateway.
  A static-only host does not run the complete application.
- Owner uploads allow 5 MiB plus multipart overhead. Netlify documents an
  effective binary request limit around 4.5 MB. Using its serverless gateway
  therefore needs a reviewed smaller upload contract or a different secure
  upload design. Free function-region changes are not available; the documented
  default is Ohio. A same-region VM frontend/backend avoids both constraints.
  [Netlify function configuration](https://docs.netlify.com/build/functions/configuration/).
- Native image normalization, SQLModel/psycopg and in-process BackgroundTasks
  require portability checks on edge or scale-to-zero runtimes. Supabase Edge
  Functions are not a drop-in Python backend: 256 MB memory and 2 seconds CPU per
  request also constrain a replacement image pipeline.
  [Edge limits](https://supabase.com/docs/guides/functions/limits).
- Supabase Free currently includes 50,000 monthly active users, 500 MB database,
  1 GB files and 5 GB egress plus 5 GB cached egress. Inactive free projects pause
  after a week. These independent quotas do not imply 50,000 image-heavy
  businesses can operate for free. Current private/no-store photo delivery must
  not assume the cached-egress allowance applies. At the 2 MiB image ceiling,
  1 GB stores roughly 500 covers before orphan/replacement overhead; this is
  arithmetic, not a capacity benchmark.
  [Supabase pricing](https://supabase.com/pricing).
- Brevo Free has 300 sends/day, shared by confirmation, resend and recovery.
  This is not 300 guaranteed registrations/day. Hosted Supabase custom SMTP
  starts with a separate 30-messages/hour limit. Approve the actual cloud Auth
  sender's egress IP in Brevo; the computer IP approved for localhost does not
  authorize a different cloud sender. Keep IP protection and verify real receipt
  and callback completion from the selected hosted system before launch.
  [Brevo plans](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans),
  [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
- Photo storage explicitly accepts loopback providers today. A hosted launch
  requires an approved exact HTTPS project origin, backend-only Storage authority
  and regression tests. Merely setting hosted environment variables is not enough.
  No production code changes were made during this research.

## Meerut-only and public readiness

Business create/patch currently restricts city to Literal["Meerut"]; transporter
creation restricts service_area similarly (backend/app/schemas.py). Keep all
business categories and verify actual local addresses/service coverage before
team approval. Do not rely on IP geolocation to determine business eligibility.
City-scoped commerce does not require the server itself to be in Meerut.

Before any public launch, select the route and approve a concrete deployment
specification. Review target/account quotas and region; restorable private
backups and explicit UUID ownership migration; production HTTPS/cookie/Auth
redirects/Google-disabled settings; private photo access and failed-upload recovery;
job recovery, dependency audit, monitoring, and restore/load tests. Never test or
purge retained/hosted data without target review and backup. Database and file
backups must both be recoverable. Do not commit private dumps or credentials.

Use a provider subdomain, or a free DNS subdomain such as DuckDNS if available,
for a zero-domain-purchase launch. No particular name is reserved or guaranteed.
A branded registered domain is a separate purchase, not something this proposal
silently includes. [DuckDNS](https://www.duckdns.org/).

## Options not to mislabel as permanent production hosting

- Vercel Hobby: personal/non-commercial restriction conflicts with StarAct.
  [Vercel rules](https://vercel.com/docs/limits/fair-use-guidelines).
- GitHub Pages: static only and explicitly disallows hosting online businesses
  or transaction-oriented commercial SaaS. [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).
- Fly.io: new-account trial is two VM-hours or seven days, whichever comes first.
  [Trial](https://docs.fly.io/about/free-trial).
- Hugging Face CPU Spaces: free demo hardware exists but sleeps after inactivity;
  this is not a verified StarAct commercial-production target.
  [Spaces](https://huggingface.co/docs/hub/spaces-overview),
  [sleep behavior](https://huggingface.co/docs/hub/main/spaces-gpus).
- Quick tunnels: temporary development URLs with no uptime guarantee; not a
  replacement for production hosting. [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

The Supabase changelog was also checked. The announced November TLS cipher
deprecation belongs in hosted compatibility review; it does not make the current
local platform publicly deployed. [Changelog](https://supabase.com/changelog).
