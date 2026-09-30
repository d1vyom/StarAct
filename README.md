# StarAct — Phase 0 Demo

Hyperlocal B2B marketplace + fulfillment for Meerut's **paper & packaging** trade.
Buyers post plain-language RFQs → AI ranks verified local suppliers → order confirmed →
local transport booked → commission earned on the transport fee only.

## Quick start

```bash
# 1. Backend (Python 3.13)
cd backend
pip install -r requirements.txt
#    DB credentials live in backend/.env (gitignored).
#    DATABASE_URL set  → Supabase Postgres
#    DATABASE_URL empty → local SQLite fallback
python -m uvicorn app.main:app --port 8000     # seeds DB automatically on first run

# 2. Frontend
cd frontend
npm install
npm run dev                                     # http://localhost:3000
```

## Demo script (hackathon)

1. Open http://localhost:3000 → **Post a requirement**
2. Paste an example RFQ (e.g. "500kg kraft paper rolls, 120 GSM, weekly") → submit
3. **Ranked matches** appear with AI fit scores + reasons (why this supplier)
4. **Select supplier** → order confirmed (pricing stays off-platform)
5. **Book transport**: pick a simulated partner, set distance → fare + **10% commission breakdown**
6. **Admin dashboard**: verify/unverify listings, watch orders, bookings, total commission

## Architecture

- `backend/` — FastAPI + SQLModel, Supabase Postgres (SQLite fallback), background
  embedding/matching tasks (Celery-shaped, ready to swap per Tech.md)
- `frontend/` — Next.js 14 + Tailwind, shadcn-style component primitives
- Matching: hybrid embeddings — OpenAI `text-embedding-3-small` when `OPENAI_API_KEY`
  is set, built-in synonym-aware local model otherwise (see `backend/app/embeddings.py`)
- Seed: 42 real-shape Meerut businesses (40 verified, 2 admin-only) + 5 transport
  partners (`backend/app/seed_data.py`), same schema the Google Places job will emit

Specs: `Brain.md` → `PRD.md` → `Tech.md` → `Data.md` → `Design.md` → `Onboarding.md` → `Plan.md`.
Build details: `BUILD_PLAN.md`.
