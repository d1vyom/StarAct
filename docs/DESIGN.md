# StarAct — Design.md
*UI/UX spec. Assumes context from Brain.md and PRD.md.*

## Screen Inventory
- Landing page (pitch + city/vertical framing)
- Supplier signup / claim-listing screen
- Supplier dashboard (profile, incoming RFQ matches)
- Buyer RFQ submission form
- Buyer match results (ranked supplier list with scores/reasoning)
- Order confirmation screen
- Transport booking screen (simulated partner selection for demo)
- Admin dashboard (businesses, orders, bookings tables)

## Core User Journeys
- **Buyer**: Land on site → describe need → view ranked matches → select supplier → confirm order → see transport booking + commission breakdown.
- **Supplier**: Claim seeded listing → verify (phone/GST) → complete profile → view incoming matches/RFQs.
- **Admin**: View all businesses/orders → verify or flag listings → monitor bookings.

## Design System Basics
- This is a B2B trade tool, not a consumer app — prioritize clarity and trust over visual flourish: clean typography, generous whitespace, one restrained primary brand color plus neutral grays.
- Match results and admin views should read as clear data tables — users are scanning for the right supplier fast, not browsing.
- Mobile-responsive is important from day one: many suppliers and transport partners will use this primarily on a phone.
