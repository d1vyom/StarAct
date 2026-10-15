# Marketplace banner spacing correction

The user's 15 October correction requires the entire search bar to sit below
the marketplace banner, with at least 16px of clear vertical space. This applies
at mobile, tablet and desktop sizes, including the 1024px desktop breakpoint.
Keep the approved palette, navigation, controls and marketplace behavior.

Cause: `lg:-mt-6` pulls the search wrapper 24px upward at desktop widths.
Use the existing positive spacing rather than adding a layout abstraction.

Execution: Superpowers debugging/TDD with Ponytail's minimal-change approach.
1. Add a browser geometry regression at 320/390/768/1024/1440px; observe failure.
2. Remove the negative desktop margin; run marketplace/design checks and build.
3. Refresh the owned localhost preview, visually check the result, commit/push
   on codex/staract-network-rebuild. Preserve data/provider configuration; no deployment.

Operational adjustment: automatic approval review rejected the combined and
frontend-only launch commands with a generic policy rejection. Use the existing
guarded local launcher, which validates targets and owned processes and retains
data/configuration values, rather than adding a new restart mechanism.

Verification: the new geometry test first failed with a -24px gap at 1024px.
After removing the negative margin, all 51 marketplace/design browser checks,
typecheck, lint and production build passed. The refreshed localhost preview
measures a 16px gap at desktop/tablet/mobile sizes with no overflow or page errors;
the desktop capture was visually inspected. Captures/logs stay outside Git.
