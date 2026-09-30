# StarAct — Brain.md
*Core context and positioning. Read this before touching any other spec file.*

## Elevator Pitch
StarAct is a hyperlocal B2B marketplace and fulfillment platform for Meerut's **paper & packaging** industry. We connect paper manufacturers, distributors, and buyers, then close the loop by booking local transport to move the goods — earning revenue from the transport commission, not a one-time lead fee.

> Vertical note: paper & packaging is used as the working vertical because it matches the founder's original example and Meerut's known industrial base. Swap this section if a different vertical is chosen — nothing downstream depends on the specific industry name.

## The Problem
- Paper & packaging suppliers and buyers in Meerut currently find each other informally — personal networks, dalals (middlemen), word of mouth, cold calls.
- Existing platforms (IndiaMART, TradeIndia, JustDial) are generic, national-scale directories: keyword-only search, no local depth, and no fulfillment. Once a lead is found, the deal and the transport both happen entirely off-platform.
- Because these platforms only provide the introduction, there's no reason to return for the next deal — classic marketplace disintermediation.

## Why StarAct Is Different
1. **Hyperlocal + single vertical first.** We deliberately start with one industry cluster in one city instead of "all businesses everywhere." This solves the cold-start liquidity problem — seeding 50-100 real, verified profiles in one vertical is achievable; seeding a generic national marketplace is not.
2. **AI-assisted matching, not keyword search.** A buyer describes their need in plain language ("need 500kg kraft paper rolls, weekly") and the system semantically matches it to the best-fit local suppliers, ranked and explained.
3. **Fulfillment, not just discovery.** Once a deal is agreed, StarAct books a local transport partner (tempo/mini-truck operator) to move the goods and takes a commission on the transport fee. This gives businesses a structural reason to keep using the platform — StarAct is now part of *executing* the deal, not just finding it.

## Business Model
- **Primary revenue**: commission on the transport fee per fulfilled order. Commission is scoped to the transport service only — not a cut of the underlying trade value — so buyers and sellers keep full control and privacy over their own pricing. This matters for early trust.
- **Future revenue**: featured/priority listings, a subscription tier for high-volume suppliers wanting steady lead flow.

## Competitive Landscape
| Player | Gap StarAct exploits |
|---|---|
| IndiaMART / TradeIndia | National scale, keyword search only, no local depth, no fulfillment |
| JustDial | General local directory, same limitations |
| Porter | Strong hyperlocal logistics in major metros, but not built around B2B trade matching |
| Informal networks / dalals | Trusted and free, but not searchable, not scalable, no data trail |

## Guiding Principles
1. One vertical, one city, done deeply — before any expansion.
2. Every feature should either increase trust or reduce friction toward a real transaction.
3. The platform must insert itself into value delivery (fulfillment), not just information exchange.
4. Asset-light, always — partner with existing local transport capacity, never own a fleet.
