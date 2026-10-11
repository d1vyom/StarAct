"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  MapPin,
  PackageCheck,
  PackageSearch,
  Truck,
  XCircle,
} from "lucide-react";
import { api, ApiError, type Order, type SupplierWorkspace } from "@/lib/api";
import { categoryLabel, formatDate, formatINR, humanize, statusTone, vehicleLabel } from "@/lib/utils";
import { PhoneGate } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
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

export default function SupplierWorkspacePage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <PageHeading
          eyebrow="Supplier"
          title="Supplier workspace"
          description="Verify your phone with a one-time code to see your listings, their verification status, the requirements you matched, and any orders you have won."
        />

        {/* Data fetching happens inside the gate, so it only runs authenticated. */}
        <PhoneGate persona="supplier" render={() => <SupplierData />} />
      </div>
    </div>
  );
}

function SupplierData() {
  const [tab, setTab] = useState<Tab>("listings");
  const [data, setData] = useState<SupplierWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setData(await api.getSupplierWorkspace());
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
  }, []);

  const listings = data?.businesses ?? [];
  const matches = data?.matches ?? [];
  const orders = data?.orders ?? [];

  if (loading) {
    return (
      <Card className="mt-5 p-6">
        <p className="text-sm text-stone-500 dark:text-stone-400">Loading your workspace…</p>
      </Card>
    );
  }

  if (error && listings.length === 0) {
    return <ErrorNote className="mt-5">{error}</ErrorNote>;
  }

  if (listings.length === 0) {
    return (
      <EmptyState
        className="mt-5"
        icon={Building2}
        title="No listings found for this number"
        description="We could not find a supplier registration on this number. If you have not registered yet, do that first — verification happens by phone call after registration."
        action={
          <Link href="/register">
            <Button>Register as a supplier</Button>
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
            count:
              t.id === "listings"
                ? listings.length
                : t.id === "matches"
                  ? matches.length
                  : orders.length,
          }))}
          value={tab}
          onChange={setTab}
          ariaLabel="Workspace sections"
        />
      </div>

      {/* (order action card defined below) */}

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
                <SupplierOrderCard key={o.id} order={o} onChanged={load} />
              ))}
            </div>
          ))}
      </div>
    </>
  );
}

/** One supplier-side order with lifecycle actions (accept/decline/deliver). */
function SupplierOrderCard({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function act(action: "accept" | "decline" | "deliver") {
    setBusy(action);
    setError("");
    try {
      if (action === "accept") await api.acceptOrder(order.id);
      else if (action === "decline") await api.declineOrder(order.id);
      else await api.deliverOrder(order.id);
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update the order.");
    } finally {
      setBusy(null);
    }
  }

  const pending = order.status === "confirmed";
  const canDeliver = order.status === "in_transit";

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-stone-900 dark:text-white">
            Order #{order.id} · {order.buyer_name}
          </p>
          <p className="mt-1 line-clamp-2 text-sm text-stone-600 dark:text-stone-300">
            {order.rfq_summary}
          </p>
        </div>
        <Badge tone={statusTone(order.status)}>{humanize(order.status)}</Badge>
      </div>

      {error && <ErrorNote className="mt-3">{error}</ErrorNote>}

      {pending && (
        <div className="mt-3 flex flex-col gap-2 border-t border-stone-100 pt-3 sm:flex-row dark:border-stone-800">
          <Button
            size="sm"
            onClick={() => void act("accept")}
            disabled={busy !== null}
            className="sm:flex-1"
          >
            <CheckCircle2 size={14} aria-hidden /> Accept order
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => void act("decline")}
            disabled={busy !== null}
          >
            <XCircle size={14} aria-hidden /> Decline
          </Button>
        </div>
      )}

      {canDeliver && (
        <div className="mt-3 border-t border-stone-100 pt-3 dark:border-stone-800">
          <Button size="sm" onClick={() => void act("deliver")} disabled={busy !== null}>
            <PackageCheck size={14} aria-hidden />
            {busy === "deliver" ? "Confirming…" : "Mark delivered"}
          </Button>
        </div>
      )}

      {order.booking && (
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-3 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
          <span className="inline-flex items-center gap-1">
            <Truck size={12} aria-hidden />
            {order.booking.partner_name} · {vehicleLabel(order.booking.vehicle_type)}
          </span>
          <span className="tabular-nums">Fare {formatINR(Number(order.booking.fare))}</span>
        </div>
      )}

      {order.status === "declined" && (
        <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">
          You declined this order. The buyer was returned to their matches to pick another
          supplier.
        </p>
      )}
    </Card>
  );
}
