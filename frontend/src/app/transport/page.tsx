"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardList, Loader2, MapPin, Search, Truck, Warehouse } from "lucide-react";
import { api, ApiError, type TransportWorkspace } from "@/lib/api";
import { formatDate, formatINR, humanize, vehicleLabel } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Input,
  InfoPanel,
  PageHeading,
  Tabs,
  VerifiedFleetBadge,
  type TabItem,
} from "@/components/ui";

type Tab = "vehicles" | "bookings";

const TABS: TabItem<Tab>[] = [
  { id: "vehicles", label: "My vehicles", icon: Truck },
  { id: "bookings", label: "Bookings", icon: ClipboardList },
];

export default function TransportWorkspacePage() {
  const [phone, setPhone] = useState("");
  const [tab, setTab] = useState<Tab>("vehicles");
  const [data, setData] = useState<TransportWorkspace | null>(null);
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
      setData(await api.getTransportWorkspace(digits));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Lookup failed.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  const partners = data?.partners ?? [];
  const bookings = data?.bookings ?? [];
  const totalFares = bookings.reduce((sum, b) => sum + b.fare, 0);

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <PageHeading
          eyebrow="Transport partner"
          title="Transport workspace"
          description="Enter the phone number you registered with to see your vehicles, their verification status, and every booking StarAct has placed with you."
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

        {searched && !loading && data && partners.length === 0 && (
          <EmptyState
            className="mt-4"
            icon={Truck}
            title="No vehicles found for that number"
            description="We could not find a transport registration on this number. Register your vehicle and the team will call to verify it."
            action={
              <Link href="/register">
                <Button>Register a vehicle</Button>
              </Link>
            }
          />
        )}

        {data && partners.length > 0 && (
          <>
            <div className="mt-6">
              <Tabs
                items={TABS.map((t) => ({
                  ...t,
                  count: t.id === "vehicles" ? partners.length : bookings.length,
                }))}
                value={tab}
                onChange={setTab}
                ariaLabel="Workspace sections"
              />
            </div>

            <div className="mt-4">
              {tab === "vehicles" && (
                <div className="space-y-3">
                  {partners.map((p) => (
                    <Card key={p.id} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-stone-900 dark:text-white">{p.name}</p>
                          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                            {vehicleLabel(p.vehicle_type)} · {p.service_area}
                          </p>
                        </div>
                        <VerifiedFleetBadge verified={p.verified} />
                      </div>

                      <p className="mt-3 text-sm text-stone-600 dark:text-stone-300">
                        Base fare{" "}
                        <span className="font-semibold text-stone-900 dark:text-white">
                          {formatINR(p.base_fare_per_km)}/km
                        </span>
                      </p>

                      {!p.verified && (
                        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                          This vehicle is not bookable yet. Our team verifies each vehicle by phone
                          before it appears in a buyer&apos;s booking list.
                        </p>
                      )}
                    </Card>
                  ))}
                </div>
              )}

              {tab === "bookings" &&
                (bookings.length === 0 ? (
                  <EmptyState
                    icon={ClipboardList}
                    title="No bookings yet"
                    description="Once your vehicle is verified and a buyer books transport for an order, it appears here."
                  />
                ) : (
                  <>
                    <InfoPanel className="mb-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        Totals
                      </p>
                      <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
                        <span className="font-semibold text-stone-900 dark:text-white">
                          {bookings.length} booking{bookings.length === 1 ? "" : "s"}
                        </span>{" "}
                        · {formatINR(totalFares)} in transport fares
                      </p>
                    </InfoPanel>

                    <div className="space-y-3">
                      {bookings.map((b) => (
                        <Card key={b.id} className="p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-stone-900 dark:text-white">
                                Booking #{b.id} · Order #{b.order_id}
                              </p>
                              <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                                {vehicleLabel(b.vehicle_type)} · {formatDate(b.created_at)}
                              </p>
                            </div>
                            <Badge tone="primary">{humanize(b.status)}</Badge>
                          </div>

                          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                            <p className="flex items-start gap-1.5 text-stone-600 dark:text-stone-300">
                              <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden />
                              {b.pickup_address || "—"}
                            </p>
                            <p className="flex items-start gap-1.5 text-stone-600 dark:text-stone-300">
                              <Warehouse size={14} className="mt-0.5 shrink-0" aria-hidden />
                              {b.drop_address || "—"}
                            </p>
                          </div>

                          <p className="mt-3 border-t border-stone-100 pt-3 text-sm dark:border-stone-800">
                            <span className="text-stone-500 dark:text-stone-400">
                              {b.distance_km} km · fare{" "}
                            </span>
                            <span className="font-semibold tabular-nums text-stone-900 dark:text-white">
                              {formatINR(b.fare)}
                            </span>
                          </p>
                        </Card>
                      ))}
                    </div>
                  </>
                ))}
            </div>
          </>
        )}

        {!searched && (
          <div className="mt-6 rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900/50 dark:text-stone-300">
            Not registered yet?{" "}
            <Link
              href="/register"
              className="font-medium text-primary-700 underline underline-offset-4 dark:text-primary-400"
            >
              Register your vehicle
            </Link>{" "}
            — e-rickshaw, auto, cab, chota hathi, tempo, mini-truck or truck.
          </div>
        )}
      </div>
    </div>
  );
}
