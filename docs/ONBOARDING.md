# StarAct — Onboarding

How businesses and transport partners get onto StarAct, and how the team verifies them.

There are **three** paths. Nothing is pre-seeded; the production database starts empty.

## 1. Self-register (website)

Supplier, buyer, or transporter submits `/register`.

| Persona | Resulting state | Visible to buyers? |
|---|---|---|
| Buyer | `verification_state = verified` immediately | n/a — buyers post RFQs right away |
| Supplier | `verification_state = unverified` | No, until the team verifies |
| Transport partner | `verified = false` | Not bookable until verified |

The confirmation screen tells the registrant exactly what happens next and reminds them that
the phone number they registered with is how they open their workspace.

There is no "claim a pre-existing listing" flow. It was removed — it depended on seeded data
and leaked unverified listings.

## 2. Field visit + spreadsheet import

The team visits businesses in Meerut, fills in the admin template, and uploads it.

1. Open `/admin`, sign in with `ADMIN_TOKEN`.
2. **Import** tab → **Download .xlsx template**. Two sheets, header rows only.
3. Fill in during the visit:
   - **Businesses:** `name`, `type` (supplier|buyer), `category`, `description`, `address`,
     `phone` (required, 10+ digits), `gst_number`, `verification_state`.
   - **Transporters:** `name`, `phone` (required), `vehicle_type`, `service_area`, `verified`.
4. **Import** tab → **Choose file to import**. Accepts `.xlsx` or `.csv`.

Rules:

- **Uniqueness key is the normalized phone** (digits, last 10 for India). A duplicate phone
  updates the existing row instead of creating a second listing.
- Imported rows are stored with `source = import`.
- Anything without an explicit verified flag stays unverified — verify during the import only
  if the visit actually confirmed it.
- A CSV uses a single sheet with a `kind` column set to `business` or `transporter`, plus
  `vehicle_type` / `service_area` / `verified` for transporter rows.
- Row-level problems are collected and reported per row; good rows still import.
- Filled sheets are **never** committed to the repo. Keep them in field storage.

## 3. Admin verify

From `/admin` (footer "Team" link — deliberately not in the public nav):

- **Businesses** tab: *Verify* / *Un-verify* a listing after the phone call. Verified suppliers
  become matchable; their embedding is recomputed in the background.
- **Fleet** tab: *Verify* / *Un-verify* a vehicle. Only verified vehicles appear in the booking
  list.

The token is held in `sessionStorage`, scoped to the browser tab and cleared when it closes.

## States

| Business | Meaning |
|---|---|
| `unverified` | Registered or imported; hidden from buyers |
| `contacted` | Outreach logged; still hidden |
| `verified` | Visible, matchable, and orderable |

Transport partners use a boolean `verified` with the same customer-facing rule.

## What a registrant sees next

- **Supplier** → `/supplier`, enter the registered phone to see the listing, its verification
  state, incoming matches, and won orders.
- **Transport partner** → `/transport`, enter the registered phone to see the vehicle, its
  verification state, and bookings.
- **Buyer** → `/rfq` immediately; no verification call required.
