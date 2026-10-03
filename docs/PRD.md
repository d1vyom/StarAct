# StarAct — PRD.md
*Product requirements. Assumes context from Brain.md.*

## Personas
1. **Supplier** — Owns/manages a paper & packaging business in Meerut, wants more buyers.
2. **Buyer** — A business (printer, distributor, retailer) needing paper/packaging stock.
3. **Transport Partner** — Owns a tempo/mini-truck, wants more local delivery bookings.
4. **Admin (StarAct team)** — Verifies listings, manages disputes, monitors matches and bookings.

## MVP Features (hackathon scope)
- Business signup / claim-listing flow (Supplier & Buyer)
- Seeded supplier directory, pulled from Google Places API for the paper/packaging vertical in Meerut
- Buyer posts a requirement as a plain-language RFQ
- AI matching: RFQ matched to a ranked list of suppliers via semantic search
- Buyer selects a supplier; deal marked as agreed (pricing negotiated off-platform for now)
- Order created → transport partner matched (simulated for demo) → booking confirmed
- Commission calculation shown on the transport booking
- Basic admin view: businesses, listings, orders, bookings

## Post-Hackathon Features
- Real transport partner onboarding + live booking (not simulated)
- Payment gateway integration for commission collection
- GST / business verification flow
- Ratings and reviews after a completed deal
- Second vertical rollout
- Native mobile app for transport partners

## Key User Flows
1. **Supplier onboarding**: claim/verify a seeded listing → complete profile → become matchable.
2. **Buyer request flow**: describe need → view ranked AI matches → contact/agree with a supplier → confirm order.
3. **Fulfillment flow**: order confirmed → transport partner matched → pickup/delivery tracked → commission settled.

## Success Metrics (post-launch)
- Number of verified supplier profiles claimed
- RFQs posted per week
- % of RFQs resulting in a confirmed order
- % of confirmed orders using StarAct transport (vs. arranged informally)
- Repeat order rate per business

## Explicitly Out of Scope (for now)
- Payment escrow for the underlying goods transaction
- Multi-city expansion
- Any vertical beyond paper & packaging
- Native mobile apps (web-first for MVP)
