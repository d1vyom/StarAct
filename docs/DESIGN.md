# StarAct design system

Light mode defaults; every surface supports dark mode and mobile. Supplied visual references remain private inspiration. Homepage artwork and copy are original.

Navy #071629, slate #1f2933, gray #6b7280, border #d1d5db, ice #eaf4ff and warm canvas #f7f7f2 combine with accessible blue actions and semantic success/pending/error accents. Actual theme aliases live in frontend/tailwind.config.ts and src/app/globals.css. Inter loads through next/font/google with system fallbacks.

Use generous spacing, clear hierarchy, restrained navigation/hero glass and readable forms. Reuse shared UI components. Enabled actions/text retain contrast in both themes; never reference undefined tokens.

Mobile uses an accessible drawer. Workspace tabs, role filters and pagination live in URLs. Show honest empty/loading/error/pending/interrupted states and direct recovery. Private actions reflect server permissions. Use visible focus, labels, responsive forms and reduced-motion support; CSS effects suffice.

Playwright covers desktop light/dark and mobile. Inspect screenshots outside Git. Credential-bearing Auth journeys disable screenshots/traces. Controlled responses prove UI behavior only; real-provider tests establish integration.
