"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  ShieldCheck,
  Truck,
  Warehouse,
  XCircle,
} from "lucide-react";
import { api, ApiError, type Order, type PublicTransportPartner } from "@/lib/api";
import { formatINR, humanize, statusTone, vehicleLabel } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  InfoPanel,
  Input,
  LoadingBlock,
  PageHeading,
  VerifiedFleetBadge,
} from "@/components/ui";

/** Mirrors COMMISSION_RATE in backend/.env. Display only — the server is authoritative. */
const COMMISSION_RATE = 0.1;

export default function OrderPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = Number(params.orderId);

  const [order, setOrder] = useState<Order | null>(null);
  const [fleet, setFleet] = useState<PublicTransportPartner[]>([]);
  const [partnerId, setPartnerId] = useState<number | null>(null);
  const [pickup, setPickup] = useState("");
  const [drop, setDrop] = useState("");
  const [distance, setDistance] = useState("12");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!Number.isFinite(orderId)) {
      setError("Invalid order id.");
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const [nextOrder, verifiedFleet] = await Promise.all([
          api.getOrder(orderId),
          api.getVerifiedFleet(),
        ]);
        setOrder(nextOrder);
        if (nextOrder.booking) {
          setPickup(nextOrder.booking.pickup_address);
          setDrop(nextOrder.booking.drop_address);
          setDistance(String(nextOrder.booking.distance_km));
        }
        setFleet(verifiedFleet);
        if (verifiedFleet.length > 0) setPartnerId(verifiedFleet[0].id);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Could not load this order.");
      } finally {
        setLoading(false);
      }
    })();
  }, [orderId]);

  const partner = useMemo(
    () => fleet.find((p) => p.id === partnerId) ?? null,
    [fleet, partnerId]
  );

  const distanceNum = Number.parseFloat(distance) || 0;
  const fare = partner ? Math.round(distanceNum * partner.base_fare_per_km * 100) / 100 : 0;
  const commission = Math.round(fare * COMMISSION_RATE * 100) / 100;

  async function book(event: React.FormEvent) {
    event.preventDefault();
    if (!partner || !order) return;
    setError("");
    setSubmitting(true);
    try {
      await api.createBooking({
        order_id: order.id,
        transport_partner_id: partner.id,
        pickup_address: pickup.trim(),
        drop_address: drop.trim(),
        distance_km: distanceNum,
      });
      const refreshed = await api.getOrder(order.id);
      setOrder(refreshed);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not complete the booking.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-16">
        <LoadingBlock label="Loading order…" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container-page py-10 sm:py-14">
        <EmptyState
          icon={Package}
          title="Order not found"
          description={error || "This order does not exist or is no longer available."}
          action={
            <Link href="/rfq">
              <Button variant="outline">Post a new requirement</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const existing = order.booking;

  /* Terminal states — the trade is over; show the outcome honestly. */
  if (order.status === "declined" || order.status === "cancelled") {
    const declined = order.status === "declined";
    return (
      <div className="container-page py-10 sm:py-14">
        <div className="mx-auto max-w-2xl">
          <EmptyState
            icon={declined ? XCircle : Ban}
            title={declined ? "The supplier declined this order" : "This order was cancelled"}
            description={
              declined
                ? "The supplier cannot fulfil this requirement. You are back on your matches page — pick another supplier to continue."
                : "You cancelled this order before dispatch. You can pick a supplier again from your matches page."
            }
            action={
              <Link href={`/rfq/${order.rfq_id}/matches`}>
                <Button>Back to matches</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (order.status === "delivered") {
    return (
      <div className="container-page py-10 sm:py-14">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
            <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" size={22} aria-hidden />
            <div>
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                Order #{order.id} delivered
              </p>
              <p className="mt-0.5 text-sm leading-relaxed text-emerald-800 dark:text-emerald-300">
                {order.supplier_name} marked this order as delivered. Thanks for trading on
                StarAct.
              </p>
            </div>
          </div>
          <Card className="mt-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-stone-900 dark:text-white">{order.supplier_name}</p>
              <Badge tone="success">Delivered</Badge>
            </div>
            {existing && (
              <p className="mt-3 border-t border-stone-100 pt-3 text-sm text-stone-600 dark:border-stone-800 dark:text-stone-300">
                Transport by {existing.partner_name} ({vehicleLabel(existing.vehicle_type)}) ·{" "}
                {existing.distance_km} km · {formatINR(existing.fare)} fare
              </p>
            )}
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Link href="/rfq">
                <Button className="w-full sm:w-auto">Post another requirement</Button>
              </Link>
              <Link href="/">
                <Button variant="ghost" className="w-full sm:w-auto">
                  Back to home
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        {/* Confirmation banner */}
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" size={22} aria-hidden />
          <div>
            <p className="font-semibold text-emerald-900 dark:text-emerald-200">
              Order #{order.id} confirmed
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-emerald-800 dark:text-emerald-300">
              {order.supplier_name} will be contacted with your requirement. Pricing is negotiated
              directly, off-platform.
            </p>
          </div>
        </div>

        {/* Order summary */}
        <Card className="mt-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Supplier
              </p>
              <h1 className="mt-1 text-lg font-bold text-stone-900 dark:text-white">
                {order.supplier_name}
              </h1>
              <p className="mt-1.5 line-clamp-2 text-sm text-stone-600 dark:text-stone-300">
                {order.rfq_summary}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Badge tone="neutral">Buyer: {order.buyer_name}</Badge>
              <Badge tone={statusTone(order.status)}>{humanize(order.status)}</Badge>
            </div>
          </div>
          {order.status === "confirmed" && (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              Awaiting the supplier&apos;s confirmation. They accept or decline from their
              workspace — transport booking opens once they accept.
            </p>
          )}
        </Card>

        {/* Transport booking */}
        <PageHeading
          className="mt-10"
          eyebrow="Fulfilment"
          title={existing ? "Transport booked" : "Book local transport"}
          description="StarAct books verified local transport to move the goods. Commission applies to the transport fee only — never to your trade value."
        />

        <ErrorNote className="mt-4">{error}</ErrorNote>

        {/* Booking opens only after the supplier accepts — the API enforces it too. */}
        {order.status === "confirmed" && !existing && (
          <Card className="mt-4 p-6">
            <p className="flex items-start gap-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              <Clock size={16} className="mt-0.5 shrink-0 text-amber-500" aria-hidden />
              Transport booking opens once {order.supplier_name} accepts the order from their
              workspace. This page updates when you reload after they confirm.
            </p>
          </Card>
        )}

        {order.status !== "confirmed" && !existing && (
          fleet.length === 0 ? (
            <EmptyState
              className="mt-4"
              icon={Truck}
              title="No verified transport available yet"
              description="Only verified vehicles can be booked. Once the team verifies a transport partner they appear here to complete this order."
              action={
                <Link href="/transport">
                  <Button variant="outline">Are you a transport partner? Register</Button>
                </Link>
              }
            />
          ) : (
            <Card className="mt-4 p-6">
              <form onSubmit={book} className="space-y-5">
                <div>
                  <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                    Choose a transport partner
                  </p>
                  <div className="mt-2 space-y-2">
                    {fleet.map((p) => {
                      const active = partnerId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPartnerId(p.id)}
                          aria-pressed={active}
                          className={
                            active
                              ? "flex w-full items-center justify-between gap-3 rounded-lg border-2 border-primary-500 bg-primary-50 px-4 py-3 text-left dark:bg-primary-900/30"
                              : "flex w-full items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white px-4 py-3 text-left transition-colors hover:border-primary-300 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-primary-700"
                          }
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-stone-900 dark:text-white">
                              {p.name}
                            </p>
                            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                              {vehicleLabel(p.vehicle_type)} · {p.service_area} ·{" "}
                              {formatINR(p.base_fare_per_km)}/km
                            </p>
                          </div>
                          <VerifiedFleetBadge verified={p.verified} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Pickup address" htmlFor="pickup">
                    <Input
                      id="pickup"
                      value={pickup}
                      onChange={(e) => setPickup(e.target.value)}
                      placeholder="Supplier godown, Meerut"
                    />
                  </Field>
                  <Field label="Drop address" htmlFor="drop">
                    <Input
                      id="drop"
                      value={drop}
                      onChange={(e) => setDrop(e.target.value)}
                      placeholder="Buyer warehouse, Meerut"
                    />
                  </Field>
                  <Field
                    label="Distance"
                    htmlFor="distance"
                    required
                    hint="Kilometres. Fares are distance-based."
                  >
                    <Input
                      id="distance"
                      type="number"
                      min="1"
                      max="500"
                      step="0.5"
                      value={distance}
                      onChange={(e) => setDistance(e.target.value)}
                      required
                    />
                  </Field>
                </div>

                {/* Fare breakdown — the only place commission appears */}
                <InfoPanel>
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Fare breakdown
                  </p>
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex justify-between text-stone-600 dark:text-stone-300">
                      <dt>
                        {distanceNum || 0} km × {formatINR(partner?.base_fare_per_km ?? 0)}/km
                      </dt>
                      <dd className="tabular-nums">{formatINR(fare)}</dd>
                    </div>
                    <div className="flex justify-between font-semibold text-stone-900 dark:text-white">
                      <dt>Transport fare (paid to partner)</dt>
                      <dd className="tabular-nums">{formatINR(fare)}</dd>
                    </div>
                    <div className="flex justify-between font-semibold text-primary-700 dark:text-primary-400">
                      <dt>StarAct commission ({COMMISSION_RATE * 100}% of transport fee)</dt>
                      <dd className="tabular-nums">{formatINR(commission)}</dd>
                    </div>
                  </dl>
                  <p className="mt-3 flex items-start gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                    <ShieldCheck size={12} className="mt-0.5 shrink-0" aria-hidden />
                    Goods value is never touched by StarAct — commission is on transport only.
                  </p>
                </InfoPanel>

                <Button type="submit" size="lg" className="w-full" disabled={submitting || !partner}>
                  {submitting ? "Booking…" : "Confirm transport booking"}
                </Button>
              </form>
            </Card>
          )
        )}

        {existing && (
          <Card className="mt-4 p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Truck size={18} className="text-primary-600 dark:text-primary-400" aria-hidden />
              <p className="font-semibold text-stone-900 dark:text-white">{existing.partner_name}</p>
              <Badge tone="primary">{vehicleLabel(existing.vehicle_type)}</Badge>
              <Badge tone="success">{humanize(existing.status)}</Badge>
            </div>

            <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              <p className="flex items-start gap-1.5 text-stone-600 dark:text-stone-300">
                <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden />
                {existing.pickup_address || "—"}
              </p>
              <p className="flex items-start gap-1.5 text-stone-600 dark:text-stone-300">
                <Warehouse size={14} className="mt-0.5 shrink-0" aria-hidden />
                {existing.drop_address || "—"}
              </p>
            </div>

            <InfoPanel className="mt-4">
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between text-stone-600 dark:text-stone-300">
                  <dt>{existing.distance_km} km fare</dt>
                  <dd className="tabular-nums">{formatINR(existing.fare)}</dd>
                </div>
                <div className="flex justify-between font-semibold text-stone-900 dark:text-white">
                  <dt>Transport fare</dt>
                  <dd className="tabular-nums">{formatINR(existing.fare)}</dd>
                </div>
                <div className="flex justify-between font-semibold text-primary-700 dark:text-primary-400">
                  <dt>StarAct commission</dt>
                  <dd className="tabular-nums">{formatINR(existing.commission)}</dd>
                </div>
              </dl>
            </InfoPanel>

            <div className="mt-4 flex items-start gap-2 rounded-lg border border-primary-200 bg-primary-50 p-4 text-sm text-primary-900 dark:border-primary-800/70 dark:bg-primary-900/30 dark:text-primary-200">
              <Package size={16} className="mt-0.5 shrink-0" aria-hidden />
              This order is now in transit with the booked partner.
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Link href="/rfq">
                <Button variant="outline" className="w-full sm:w-auto">
                  Post another requirement
                </Button>
              </Link>
              <Link href="/">
                <Button variant="ghost" className="w-full sm:w-auto">
                  Back to home
                </Button>
              </Link>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
