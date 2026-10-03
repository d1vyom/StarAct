# StarAct — Product requirements

Paper & packaging B2B marketplace + fulfillment in **Meerut**. Commission is on the **transport
fee only**.

## Personas

1. **Supplier** — paper mill, converter, or packaging business in Meerut; wants qualified
   local demand without paying for it.
2. **Buyer** — printer, converter, distributor, or retailer who needs stock on a schedule.
3. **Transport partner** — operator of an e-rickshaw, auto, cab, chota hathi, tempo,
   mini-truck, or truck.
4. **Admin (StarAct team)** — verifies listings after a call or field visit, imports visit
   sheets, monitors orders and commission.

## Positioning

A narrow, deep network for one industry in one city rather than a horizontal classifieds
marketplace. The moat is the **verified local supply graph plus the fulfilment layer**:
discovery finds the supplier, and the same platform moves the goods. Trade value stays
off-platform, so the only revenue is transport commission — which aligns StarAct with getting
the order delivered, not with intermediating the deal.

## How the network fills

The production database starts **empty**. No scraping, no sample businesses in git.

1. **Self-register** — supplier, buyer, or transporter submits a profile. Suppliers and
   transporters stay unverified until the team confirms them by phone. Buyers can post an RFQ
   immediately.
2. **Field spreadsheet import** — the team visits businesses, records them in the admin
   template, and uploads it. Same uniqueness rule: **normalized phone**.

Unverified rows never appear in the buyer directory, in RFQ matches, or in the booking list.

## MVP features

- Register as supplier, buyer, or transporter, with clear next-step messaging
- Admin `.xlsx` / `.csv` import after field visits (idempotent on phone)
- Admin verify / un-verify for both businesses and transport partners
- Buyer posts a plain-language RFQ (example prompts, optional category)
- Background matching to **verified** suppliers, ranked, each with a plain-language reason
- Buyer confirms an order (goods price stays off-platform)
- Book a **verified** local vehicle; distance × base fare; 10% commission on the fare only
- Supplier workspace and transport workspace, looked up by the phone used at registration
- Admin overview: counts, verification progress, orders, commission earned

## Flows

1. Register or import → admin verifies → listing becomes matchable / bookable.
2. Buyer describes the need → ranked matches → select supplier → order.
3. Book transport → fare and commission shown transparently → order in transit.

## Success metrics

- Verified suppliers and verified transport partners (the network's actual size)
- RFQs per week, and RFQ → order conversion
- Share of orders that book StarAct transport
- Repeat RFQs per buyer; median time from RFQ to order

## Out of scope (this phase)

- Payment gateway / escrow on goods value
- Automated GST registry verification
- Second city or second vertical
- Native mobile apps
- Push notifications and SMS delivery (OTP returns the code in dev)
