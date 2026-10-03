"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, ClipboardList, Loader2, MapPin, PackageSearch, Search, Truck } from "lucide-react";
import { api, ApiError, type SupplierWorkspace } from "@/lib/api";
import { categoryLabel, formatDate, formatINR, humanize, vehicleLabel } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Input,
  PageHeading,
  Tabs,
  VerificationBadge,
  type TabItem,
} from "@/components/ui";

type Tab = "listings" | "matches" | "orders";

const TABS: TabItem<Tab>[] = [
  { id: "listings", label: "My listings", icon: Building2 },
  { id: "matches", label: "Incoming matches", icon: PackageSearch },
  { id: "orders", label: "Orders", icon: ClipboardList },
];

/** Stable per-tab key so the lookup survives a refresh in the same tab. */
const STORAGE_KEY = "staract.supplierPhone";

export default function SupplierWorkspacePage() {
  const [phone, setPhone] = useState("");
  const [tab, setTab] = useState<Tab>("listings");
  const [data, setData] = useState<SupplierWorkspace | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function lookup(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      setError("Enter the 10-digit phone number you registered with.");
      return;
    }

    setLoading(true);
    setSearched(true);
    try {
      const result = await api.getSupplierWorkspace(digits);
      setData(result);
      try {
        window.sessionStorage.setItem(STORAGE_KEY, digits);
      } catch {
        /* private browsing — the lookup still works, it just will not be remembered */
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Lookup failed.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  const listings = data?.businesses ?? [];
  const matches = data?.matches ?? [];
  const orders = data?.orders ?? [];

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <PageHeading
          eyebrow="Supplier"
          title="Supplier workspace"
          description="Enter the phone number you registered with to see your listings, their verification status, the requirements you matched, and any orders you have won."
        />

        <Card className="mt-8 p-6">
          <form onSubmit={lookup} noValidate>
            <Field
              label="Registered phone number"
              htmlFor="phone"
              required
              hint="We match on the last 10 digits, so the format does not matter."
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  autoComplete="tel"
                />
                <Button type="submit" disabled={loading} className="shrink-0">
                  {loading ? (
                    <>
                      <Loader2 className="animate-spin" size={16} aria-hidden /> Looking up…
                    </>
                  ) : (
                    <>
                      <Search size={16} aria-hidden /> Open workspace
                    </>
                  )}
                </Button>
              </div>
            </Field>
          </form>
          <ErrorNote className="mt-3">{error}</ErrorNote>
        </Card>

        {searched && !loading && data && listings.length === 0 && (
          <EmptyState
            className="mt-4"
            icon={Building2}
            title="No listings found for that number"
            description="We could not find a supplier registration on this number. If you have not registered yet, do that first — verification happens by phone call after registration."
            action={
              <Link href="/register">
                <Button>Register as a supplier</Button>
              </Link>
            }
          />
        )}

        {data && listings.length > 0 && (
          <>
            <div className="mt-6">
              <Tabs
                items={TABS.map((t) => ({
                  ...t,
                  count:
                    t.id === "listings" ? listings.length : t.id === "matches" ? matches.length : orders.length,
                }))}
                value={tab}
                onChange={setTab}
                ariaLabel="Workspace sections"
              />
            </div>

            <div className="mt-4">
              {tab === "listings" && (
                <div className="space-y-3">
                  {listings.map((b) => (
                    <Card key={b.id} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-stone-900 dark:text-white">{b.name}</p>
                          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                            {categoryLabel(b.category)} · joined {formatDate(b.created_at)}
                          </p>
                        </div>
                        <VerificationBadge state={b.verification_state} />
                      </div>

                      {b.description && (
                        <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                          {b.description}
                        </p>
                      )}

                      {b.address && (
                        <p className="mt-2.5 inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                          <MapPin size={12} aria-hidden /> {b.address}
                        </p>
                      )}

                      {b.verification_state !== "verified" && (
                        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                          Your listing is hidden from buyers until our team completes the verification
                          call. You can update your details in the meantime.
                        </p>
                      )}
                    </Card>
                  ))}
                </div>
              )}

              {tab === "matches" &&
                (matches.length === 0 ? (
                  <EmptyState
                    icon={PackageSearch}
                    title="No requirements matched you yet"
                    description="Once buyers post requirements in your categories, they appear here ranked by fit."
                  />
                ) : (
                  <div className="space-y-3">
                    {matches.map((m) => (
                      <Card key={m.id} className="p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                            Match
                          </p>
                          <Badge tone="primary">{Math.round(m.score * 100)}% fit</Badge>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                          {m.reason}
                        </p>
                      </Card>
                    ))}
                  </div>
                ))}

              {tab === "orders" &&
                (orders.length === 0 ? (
                  <EmptyState
                    icon={ClipboardList}
                    title="No orders yet"
                    description="When a buyer selects you from their matches, the order appears here."
                  />
                ) : (
                  <div className="space-y-3">
                    {orders.map((o) => (
                      <Card key={o.id} className="p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-stone-900 dark:text-white">
                              Order #{o.id} · {o.buyer_name}
                            </p>
                            <p className="mt-1 line-clamp-2 text-sm text-stone-600 dark:text-stone-300">
                              {o.rfq_summary}
                            </p>
                          </div>
                          <Badge tone={o.status === "in_transit" ? "info" : "primary"}>
                            {humanize(o.status)}
                          </Badge>
                        </div>

                        {o.booking && (
                          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-3 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
                            <span className="inline-flex items-center gap-1">
                              <Truck size={12} aria-hidden />
                              {o.booking.partner_name} · {vehicleLabel(o.booking.vehicle_type)}
                            </span>
                            <span className="tabular-nums">Fare {formatINR(o.booking.fare)}</span>
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                ))}
            </div>
          </>
        )}

        {!searched && (
          <div className="mt-6 rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900/50 dark:text-stone-300">
            Have you not registered yet?{" "}
            <Link
              href="/register"
              className="font-medium text-primary-700 underline underline-offset-4 dark:text-primary-400"
            >
              Register your business
            </Link>{" "}
            — you will be verified by a phone call before you appear to buyers.
          </div>
        )}
      </div>
    </div>
  );
}
