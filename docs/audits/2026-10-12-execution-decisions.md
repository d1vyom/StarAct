# StarAct execution decisions

Chronological rulings collected from the ignored execution ledger. Each states its reason and cost if wrong. The ledger is retained locally as required by AGENTS.md; private artifacts remain outside Git.

1. Reuse the approved feature branch/workspace to preserve its local setup. Cost: work remains coupled to the existing checkout.
2. Require an explicit pre-dotenv migration URL to avoid accidental hosted changes. Cost: operators must export the target manually.
3. Move team access to server cookies early and use native Web Locks for browser refresh coordination. Cost: browser compatibility needs checking; temporary phone compile adapters were later removed.
4. Fence matching with a five-minute lease for interrupted-worker recovery. Cost: slow matching may need another quota-bound retry.
5. Correct dark button contrast and unsupported GST copy during marketplace work. Cost: minor visual/copy differences from the preceding task.
6. Add optional target_business_id so private-demand owners can contact current supplier matches. Cost: one additional request field to maintain.
7. Allow one active order per inquiry as well as per demand, preventing duplicate supply confirmations. Cost: finish/cancel the current trade before starting another from that thread.
8. Snapshot commission rates to four decimals; preserve unknown historical rates as NULL. Cost: reconciliation may require original evidence.
9. Expose authorized booking detail for address and delivery review. Cost: one additional scoped endpoint.
10. Use UUID Next output directories to avoid cross-run manifest corruption. Cost: ignored caches occupy disk; automatic review rejected their deletion, which was not retried through a workaround.
11. Exclude ephemeral generated dev validators from standalone tsc; production types remain authoritative. Cost: dev validators depend on their own Next run.
12. Show six current profile posts plus the paginated marketplace link. Cost: one bounded public read per profile.
13. Recover imports only after a five-minute stale lease, with normalized contact/kind/name identity hashes for idempotency. Cost: retry waits and ambiguous profile identities may require review; account ownership is never inferred.
14. Retire unresolved legacy deliveries before restoring distinct verified-owner orders. Cost: fresh delivery requests may be necessary; historical actors/timestamps are not invented.
15. Preserve historical phone tables while retiring authority and returning410. Cost: a later retention migration may be needed.
16. Pin patched selector-parser7.1.6 and track unpatched development-only braces advisories. Cost: upstream development-tool resource-exhaustion risk remains.
17. Restore only runner-generated source changes, preserving user changes and caches. Cost: retained disk use.
18. Run the fresh whole-branch review before the final rehearsal commit. Cost: subsequent harness changes rely on regression tests and parent verification, without another review.
19. Keep Google consent/public SMTP as external gates; local Mailpit proves only local delivery. Cost: public onboarding is not verified until those gates close.
20. Leave hosted migration/deployment unexecuted without a reviewed backed-up target and permission. Cost: hosted legacy conflicts remain undiscovered until rehearsal.
21. Preserve supplier-decline blocking after any historical transporter acceptance. Cost: buyer cancellation is needed to retire that trade.
22. Preserve original RFQ authorship and also require current business ownership after transfer. Cost: private historical posts need separate reconciliation for a new owner.
23. Restrict team overrides to audited acceptance or atomic retirement of unpicked deliveries; assigned transporters record transit/delivery. Cost: disputed delivery needs a separately reviewed evidence workflow.
24. Bound XLSX declared dimensions to2001 physical rows,32 columns per sheet and64032 combined cells. Cost: oversized formatting/dimensionless exports must be resaved using the template.
25. Retain the ignored execution ledger because AGENTS.md requires it for resumption. Cost: local task artifacts occupy disk.

## Deferred minors

- Simultaneous refresh covers one account/two tabs; the second-account simultaneous-refresh isolation case remains untested. Separate-account privacy is covered by the network journey.
- Unused listBusinesses, submitRFQ, deliverOrder, getVerifiedFleet/getVehicleTypes and three listAll wrappers (about16 lines) remain for optional later deletion.
