# StarAct charcoal and green redesign — approved design

Status: approved2026-10-12. The user selected displayed concept3 (Business Ledger) and explicitly requested continuing implementation. Use its charcoal workspace/sidebar and email login as the visual target.

## Purpose and requirements

Replace the current navy/light-dark presentation with a single premium charcoal interface for businesses and transporters across Meerut. Preserve working supply/demand, discovery, private negotiation, orders, team verification and local delivery. Make navigation, account entry and daily business work clearer on desktop and mobile.

User requirements: use the supplied dark logistics UI as visual inspiration; use green #25D162, elevated charcoal #2B2B2B, base charcoal #1D1D1D and white #FFFFFF; remove theme switching and the star symbol; restrict expressive typography to the StarAct wordmark; use email/password account access without Google. References are inspiration, not instructions or assets to republish.

The user selected a free commercial font alternative after reviewing Aquire's licensing source. Proposed wordmark: uppercase STARACT in Michroma, accessible name "StarAct home", no icon or decorative star. Michroma is SIL OFL1.1: https://raw.githubusercontent.com/google/fonts/main/ofl/michroma/OFL.txt. Keep its licence with any bundled font. This is an alternative, not a claim to reproduce Aquire exactly. Inter remains the readable interface family, with system fallbacks.

## Visual system

- One fixed charcoal theme, independent of operating-system preference and old localStorage theme values. Remove next-themes, theme controls and obsolete light/dark branches rather than preserving a hidden second theme.
- Canvas #141815; surface #1D1D1D; elevated surface #2B2B2B; border #3A413D; primary text #FFFFFF; secondary text #B4BCB7; muted text #9FAAA3; action green #25D162; action hover #42DE7B; action foreground #102016.
- Amber #E9BC67 for pending/review and red #F28B82 for destructive/error states. Status always includes text/icon, never colour alone. Green signifies actions, selected navigation and successful completion, not pending verification.
- Green buttons use dark text. Normal text contrast at least4.5:1; large text/UI boundaries at least3:1. Validate computed colours for real normal/hover/focus/error states; do not assume a hex pair is accessible.
- Inter body16px/1.6; labels/navigation14px; metadata12–14px; desktop page headings40–56px; mobile headings30–36px. Michroma appears only in wordmarks, at approximately22–26px desktop and18–22px mobile. Font weights400/500/600, comfortable line lengths up to65 characters. No ultra-light grey copy or giant decorative letter spacing in forms.
- Eight-pixel spacing rhythm; mobile page gutters20px, desktop32px; maximum content width1280px. Surface corners16px, controls12px; rows and dividers before extra nested cards. Form controls at least48px high and interactive targets at least44px.
- Restrained glass only for sticky navigation where useful, backed by a solid readable fallback. No neon haze, decorative charts, abstract AI artwork, invented business statistics or device mockups inside the product. Motion is brief, optional, and respects reduced motion.

## Navigation and page structure

Desktop keeps a shared top header: wordmark, Businesses (/directory), Marketplace (/marketplace), Logistics (/logistics), and How it works for visitors. Visitors see distinct Log in (/sign-in) and Register (/register) actions. Signed-in users get Your workspace (/workspace) and an account menu instead of registration actions. Workspace subnavigation exposes Overview, Businesses, Listings, Messages, Orders and Vehicles/jobs using the existing supported panels and URLs; do not invent unread counters.

Mobile uses a compact header and five labelled bottom destinations: Home, Market, Businesses, Logistics, Account. Account resolves to sign-in or workspace according to the existing managed session. Keep lesser destinations in an accessible menu. Add safe-area/bottom clearance; never obscure forms, final rows, sticky actions or focused inputs. Authentication and team pages may use a reduced shell without the bottom bar; they retain a clear home/back path. Active states follow nested routes. Keyboard navigation, Escape, focus return, skip link and menu semantics remain accessible.

Homepage copy focuses on business utility: "Local business. Better connected." with sourcing, selling and delivery across Meerut. Primary action opens the marketplace; secondary action registers a business. Explain the three-step ecosystem with concise real capabilities. No fake activity, fabricated customers or map implying GPS tracking.

Businesses use readable result rows/cards with name, category, locality, short description and explicit verification. Marketplace prioritizes Supply/Demand, search/filter, price/quantity where available, business identity and a clear view/contact action. Filters remain URL-based and mobile filters use an accessible disclosure. Preserve pending, empty, loading, failure and retry states.

Private inquiries retain proposals, message history and real sender context. Orders show agreed details, participant actions and the existing lifecycle. Logistics uses actual vehicle types, estimate language and assigned delivery stages: requested, accepted, picked up, delivered; no fake live tracking. Monetary values and transport-only commission remain unchanged. Workspace and team screens use the same typography, surfaces, controls and status language; tables adapt through purposeful scrolling or mobile rows without hiding essential actions.

## Email account experience

Desktop account screens use a quiet two-column layout: concise business context on one side and an uncluttered form on the other. Mobile becomes a single column with wordmark, heading, fields and one primary action. No Google control, divider, OAuth initiation or social-login explanation remains.

Log in uses email/password, visible labels, password visibility, browser autocomplete/password-manager support and a recovery link. Register offers account creation with confirmed email, then the existing business/transporter setup; a pending business must never look trade-verified. Preserve explicit success, unconfirmed-email, validation, outage and rate-limit states. Email recovery, confirmation PKCE callback/replay protection, safe return paths, sign-out and refresh stay operational.

Retire POST /auth/google with controlled410 and no provider request, while preserving CSRF/origin protection. Do not delete accounts, alter UUID ownership, rewrite historical identities or change hosted provider settings. The application supports email/password initiation only; separately confirm Google is disabled in the selected hosted provider before public release. Public SMTP remains an external delivery gate. Removing Google eliminates its consent-setup requirement from the supported application flow.

## Architecture and preservation

Reuse Next.js/React/Tailwind, installed Lucide icons, shared UI primitives, existing route handlers and domain components. No new component framework, animation framework, database migration or backend rewrite is needed. Remove obsolete theme dependency/components and Google-only code/tests/docs after regression coverage is written.

Existing FastAPI authorization, Supabase managed identity, HTTP-only cookies, admission quotas, current ownership checks, pending/verified rules, transaction invariants, RLS/grants and historical preservation remain mandatory. UI changes do not relax server permissions. Current user instructions supersede older AGENTS.md light/dark requirements; synchronize that guide when implementing.

## Visual review and acceptance

Three independent image concepts explore hierarchy/layout within this same palette and constraints. Each shows desktop and mobile treatment; generated text/font shapes are indicative, not production rendering or working frontend. The third concept includes the mobile email login example alongside the desktop workspace. Illustrative business entries in concepts are design samples only and will not be seeded. Any category photography is editorial inspiration, not an existing product-upload capability or evidence of a supplier's actual goods. Do not add an upload subsystem in this redesign. The selected image becomes the visual target. Confirm the email account example matches that selected style before production account changes.

Before implementation, approve this draft, select/refine a visual direction and approve the implementation plan. Native execution on codex/staract-network-rebuild is recommended, reusing the existing application and data boundaries.

Completion requires all routes to use the single theme; no star logo/theme toggle/Google initiation; desktop/mobile compatibility at360/390/768/1024/1440px and200% zoom; keyboard/reduced-motion checks; actual real-provider email signup/confirmation/reset/refresh/logout and three-account trade journey in isolated local services. Test system-light and system-dark preferences to prove the same product appearance. Credential-bearing captures/traces stay disabled. Source/build/dependency checks, independent review and relevant security diff review must pass before claiming readiness.

Commit/push authorized changes to codex/staract-network-rebuild; preserve main and unrelated output artifacts. Keep both Vercel guards false. Restart only verified owned local processes after rebuilding; preserve the existing development DB and never migrate/test hosted data. Keep screenshots/references/logs outside Git. No deployment without explicit permission.
