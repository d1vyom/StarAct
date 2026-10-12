# StarAct design system

The user-approved Business Ledger direction uses one fixed charcoal mode across desktop, tablet and mobile, independent of system preference and stale theme storage. Private supplied references and generated concepts remain outside Git.

Canvas #141815, surface #1D1D1D, elevated #2B2B2B, border #3A413D, white text, secondary #B4BCB7 and muted #9FAAA3 support green #25D162 actions with #102016 text and #42DE7B hover. Pending/error states keep amber/red and explicit text. Enabled normal text meets 4.5:1; input boundaries meet 3:1. Tailwind/globals provide the actual aliases; input borders use stone 500 for contrast.

Inter is interface text at 16px/1.6, with 14px labels/navigation and 12–14px metadata. The text-only STARACT wordmark uses bundled Michroma at 22px mobile / 24px desktop, licensed SIL OFL1.1 with its font. No star symbol, theme switch or Google account control remains. Michroma is a free commercial alternative, not Aquire.

Use an eight-pixel spacing rhythm, 20px mobile gutters, 32px desktop gutters, 1280px maximum content, 16px surfaces and 12px controls. Fields are 48px high; actions retain 44px targets. Glass is confined to sticky navigation with a solid fallback. Avoid decorative charts, fake GPS, invented statistics and extra card nesting.

Desktop exposes Businesses, Marketplace and Logistics, visitor Log in/Register or signed-in workspace/account. Mobile has five labelled bottom destinations and an accessible Escape/focus-return drawer. Auth/team screens omit bottom navigation. Workspace has desktop sidebar/mobile scrolling tabs; URL tab/filter/pagination semantics remain. Profile routes activate Businesses. Keep bottom safe-area/focus clearance, 200% reflow and reduced motion.

Email login/register/recovery share quiet responsive forms and password visibility. Account confirmation differs from business verification. Public discovery, supply/demand, private negotiation, orders, delivery jobs and team review share tokens and honest empty/loading/error/pending/interrupted states. Delivery timelines show recorded timestamps and explicitly unknown historical steps.

Playwright covers desktop/tablet/mobile, five representative widths, keyboard use, reduced motion and computed contrast. Visual QA compares actual product captures to the selected concept at matching viewports; see [design QA](../design-qa.md) and [release evidence](audits/2026-10-12-charcoal-green-verification.md). Credential-bearing Auth/team entry disables screenshots/traces/video. Controlled UI fixtures prove presentation; separate loopback-provider tests establish real integration.
