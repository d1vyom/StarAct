"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, MapPin, Truck, Warehouse } from "lucide-react";
import { api, ApiError, type TransportWorkspace } from "@/lib/api";
import { formatDate, formatINR, humanize, vehicleLabel } from "@/lib/utils";
import { PhoneGate } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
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
  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <PageHeading
          eyebrow="Transport partner"
          title="Transport workspace"
          description="Verify your phone with a one-time code to see your vehicles, their verification status, and every booking StarAct has placed with you."
        />

        {/* Data fetching happens inside the gate, so it only runs authenticated. */}
        <PhoneGate persona="transport" render={() => <TransportData />} />
      </div>
    </div>
  );
}

function TransportData() {
  const [tab, setTab] = useState<Tab>("vehicles");
  const [data, setData] = useState<TransportWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setData(await api.getTransportWorkspace());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load your workspace.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadTick]);

  const partners = data?.partners ?? [];
  const bookings = data?.bookings ?? [];
  const totalFares = bookings.reduce((sum, b) => sum + b.fare, 0);

  if (loading) {
    return (
      <Card className="mt-5 p-6">
        <p className="text-sm text-stone-500 dark:text-stone-400">Loading your workspace…</p>
      </Card>
    );
  }

  if (error && partners.length === 0) {
    return (
      <div className="mt-5">
        <ErrorNote>{error}</ErrorNote>
        <Button variant="outline" className="mt-3" onClick={() => setReloadTick((t) => t + 1)}>
          Try again
        </Button>
      </div>
    );
  }

  if (partners.length === 0) {
    return (
      <EmptyState
        className="mt-5"
        icon={Truck}
        title="No vehicles found for this number"
        description="We could not find a transport registration on this number. Register your vehicle and the team will call to verify it."
        action={
          <Link href="/register">
            <Button>Register a vehicle</Button>
          </Link>
        }
      />
    );
  }

  return (
    <>
      <div className="mt-5">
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
  );
}
