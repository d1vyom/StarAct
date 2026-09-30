# StarAct — Data.md
*Seeding and matching pipeline spec. Assumes context from Tech.md.*

## Google Maps Seeding Plan
- Runs as a **Celery background job** (not an inline API request — see Tech.md), so it can be triggered on-demand or scheduled without blocking the app.
- Query the Google Places API for categories relevant to the paper & packaging vertical in Meerut — e.g. "paper suppliers Meerut", "packaging materials Meerut", "paper mill Meerut", "cardboard box manufacturer Meerut".
- Pull fields: name, formatted_address, geometry (lat/lng), formatted_phone_number, business_status, types, rating (if available).
- Normalize into the `Business` table with `verified = false`, `source = 'maps'`.
- Dedupe by name + address similarity before insert.
- Stay mindful of the Places API free tier (5,000-10,000 calls/month per SKU, per Tech.md) — a one-time 30-50 business seed is trivial, but re-seeding jobs should be rate-aware.

## Verification States
| State | Meaning |
|---|---|
| `unverified` | Pulled from Maps, not yet contacted. Visible in admin only, not shown to buyers. |
| `contacted` | Outreach attempted (call/WhatsApp logged). |
| `verified` | Business confirmed details, claimed the profile, agreed to be listed. Visible to buyers in matches. |

## RFQ → Embedding Pipeline
1. On RFQ submission, the FastAPI endpoint enqueues a **Celery task** to generate the embedding — the API responds immediately rather than waiting on the embeddings API call.
2. The embedding is stored as a vector on the RFQ record (`pgvector`) once the task completes.
3. Supplier listings are embedded the same way (category + description) at creation/claim time.
4. Match query: cosine similarity between the RFQ embedding and supplier embeddings, filtered to `verified = true` and matching category.
5. Frequent/repeat match queries are cached in Redis (per Tech.md) to avoid recomputing on every page view.
6. Return top-N ranked matches with score, for display in the buyer match results screen.
