# StarAct — Design

B2B trade tool: clarity and trust over visual flourish. Light mode is the default; every screen
ships `dark:` variants and is checked with a Playwright dark-mode screenshot.

## Tokens

Defined in `frontend/tailwind.config.ts` and `frontend/src/app/globals.css`.

- **Primary:** deep teal (`primary` scale). Used for primary actions, links, focus rings.
- **Accent:** amber, used sparingly (contacted/unverified states, minor highlights).
- **Neutrals:** stone. Light surface `stone-50`, cards `white`; dark surface `stone-950`,
  cards `stone-900`.
- **Semantic:** emerald = verified / success, amber = pending, sky = import/info,
  red = error only.
- **Type:** Inter, loaded via `next/font/google` (no layout shift, `font-sans` wired to it).
- **Radius:** `rounded-lg` for controls, `rounded-xl` for cards and containers.

## Motion

- `animate-rise` — entrance translation + fade. Stagger with `animate-rise-1` … `-4`.
- `hero-grid` — radial-masked grid backdrop for the hero, teal-tinted, re-tinted for dark.
- `drift` / `hero-glow` — optional slow glow drift (opt-in class; not on by default).
- `prefers-reduced-motion` collapses all of the above to ~0ms (wired in `globals.css`).
- Framer-motion is **not** a dependency. CSS covers every interaction we need; do not add it
  back for a single effect.

Reference Inspira UI, Animate UI, Skiper UI, and Stitch for **layout and motion ideas**.
Implement in StarAct tokens — do not paste foreign themes or copy their CSS wholesale.

## Screens

| Route | Purpose |
|---|---|
| `/` | Landing — hero, three personas, fleet band, category band, commission trust line |
| `/register` | Supplier / buyer / transporter signup, with next-step messaging per persona |
| `/directory` | Verified suppliers only; honest empty state; search + category filter |
| `/rfq` | Plain-language requirement with example prompts and category chips |
| `/rfq/[id]/matches` | RFQ summary + ranked matches, each with score, reason, and contact details |
| `/rfq/[id]/order/[orderId]` | Confirm order, pick verified fleet, fare + commission breakdown |
| `/supplier` | Supplier workspace — listings, incoming matches, won orders (by phone) |
| `/transport` | Transport workspace — vehicles, verification state, bookings + fare totals |
| `/admin` | Token gate, overview stats, verify businesses/fleet, spreadsheet import |

## Journeys

- **Buyer:** land → post RFQ → review matches → select supplier → confirm order → book transport.
- **Supplier:** register (or field import) → wait for verification → workspace.
- **Transporter:** register vehicle → verified → bookable → workspace.
- **Admin:** token → review registrations → verify after a call/visit → import field sheet.

## Component structure

- `components/ui/` — `Button`, `Card`, `Badge`, `Field`/`Input`/`Select`/`Textarea`, `Tabs`,
  and feedback (`EmptyState`, `ErrorNote`, `SuccessNote`, `LoadingBlock`, `InfoPanel`).
  Import from the `@/components/ui` barrel, never from individual files.
- `components/layout/` — sticky `SiteHeader` (with mobile drawer), `SiteFooter`, theme
  provider/toggle.
- `components/marketing/` — landing-only sections.
- `app/` — routes only; no shared primitives defined inline.

## States and feedback

Every data view handles four states: loading, empty, error, loaded.

- Empty states must be **honest** — an empty production directory is expected, so invite the
  first registration rather than showing an apologetic error.
- Errors use `ErrorNote` (red panel) and stay close to the control that failed.
- Confirmations use `SuccessNote`.
- Buttons disable while in flight and show a spinner plus a progress label.

## Mobile

Header collapses to a drawer below `md`; the drawer carries the same links plus the register
CTA. Backdrop sits below the drawer so links stay tappable. Admin tables scroll horizontally;
stat grids go 2-up on phones. Suppliers and drivers are primarily on phones — test at Pixel 7
width in the Playwright `mobile` project.

## Accessibility

- Skip-to-content link; `<header>`/`<main>`/`<footer>` landmarks.
- Visible focus rings on all interactive elements (`:focus-visible` in `globals.css`).
- Icons are `aria-hidden`; icon-only buttons carry `aria-label`.
- Card grids use `<ul role="list">` / `<li>` so they are navigable and easy to target in tests.
- Verified/unverified state is conveyed by text, not colour alone.
