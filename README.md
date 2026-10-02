# StarAct

Hyperlocal B2B marketplace + fulfillment for Meerut's **paper & packaging** trade.

Buyers post plain-language requirements → verified local suppliers are matched →
orders are fulfilled by local transport partners (e-rickshaw, auto, cab, chota hathi,
tempo, mini-truck, truck). StarAct earns commission on the **transport fee only**.

## Quick start

```bash
# 1. Backend — Supabase Postgres (see backend/.env.example)
cd backend
python -m uvicorn app.main:app --reload --port 8000   # API docs: /docs

# 2. Frontend
cd frontend
npm install
npm run dev                                            # http://localhost:3000
```

Set `DATABASE_URL` in `backend/.env` to your Supabase pooled URI (port 6543).
For offline dev only: `ALLOW_SQLITE=true`.

## Flows

1. **Register** (`/register`) — supplier, buyer, or transporter self-registration.
2. **Post a requirement** (`/rfq`) — describe the need in plain language.
3. **Matches** (`/rfq/[id]/matches`) — ranked verified suppliers with reasons.
4. **Order + transport** (`/rfq/[id]/order/[orderId]`) — confirm order, book fleet,
   see fare + commission breakdown.
5. **Directory** (`/directory`) — verified suppliers only.
6. **Admin** (`/admin`) — verify listings, monitor orders and bookings.

## Docs

- `AGENTS.md` — agent guide (stack, MCPs, commands, conventions)
- `PRD.md` / `Tech.md` — product + technical specs
- `Brain.md`, `Data.md`, `Design.md`, `Onboarding.md`, `Plan.md` — background specs
