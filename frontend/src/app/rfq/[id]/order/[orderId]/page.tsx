"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  MapPin,
  Package,
  Truck,
  Warehouse,
} from "lucide-react";
import { api, CATEGORY_LABELS, formatINR, type Booking, type Order, type TransportPartner } from "@/lib/api";
import { Badge, Button, Card, Input, VerificationBadge } from "@/components/ui";

export default function OrderPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = Number(params.orderId);
  const [order, setOrder] = useState<Order | null>(null);
  const [partners, setPartners] = useState<TransportPartner[]>([]);
  const [partnerId, setPartnerId] = useState<number | null>(null);
  const [pickup, setPickup] = useState("Supplier godown, Meerut");
  const [drop, setDrop] = useState("Buyer warehouse, Meerut");
  const [distance, setDistance] = useState("12");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [bookingNow, setBookingNow] = useState(false);

  const partner = useMemo(
    () => partners.find((p) => p.id === partnerId) ?? null,
    [partners, partnerId]
  );
  const distanceNum = parseFloat(distance) || 0;
  const fare = partner ? Math.round(distanceNum * partner.base_fare_per_km) : 0;
  const commission = Math.round(fare * 0.1 * 100) / 100;

  useEffect(() => {
    (async () => {
      const o = await api.getOrder(orderId);
      setOrder(o);
      setBooking(o.booking);
      const ps = await api.getTransportPartners();
      setPartners(ps);
      if (ps.length > 0) setPartnerId(ps[0].id);
    })().catch((e) => alert(e instanceof Error ? e.message : "Failed to load order"));
  }, [orderId]);

  async function book() {
    if (!partner || !order) return;
    setBookingNow(true);
    try {
      const b = await api.createBooking({
        order_id: order.id,
        transport_partner_id: partner.id,
        pickup_address: pickup,
        drop_address: drop,
        distance_km: distanceNum,
      });
      setBooking(b);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Booking failed");
    }
    setBookingNow(false);
  }

  if (!order) {
    return (
      <div className="container-page py-20 text-center text-sm text-stone-600 dark:text-stone-300">Loading order…</div>
    );
  }

  return (
    <div className="container-page py-10">
      <div className="mx-auto max-w-2xl">
        {/* Order confirmed banner */}
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <CheckCircle2 className="shrink-0 text-emerald-600" size={24} />
          <div>
            <p className="font-semibold text-emerald-800">Order confirmed</p>
            <p className="text-sm text-emerald-700">
              {order.supplier_name} will be contacted with your requirement. Pricing is negotiated
              directly — off-platform, as always.
            </p>
          </div>
        </div>

        {/* Order summary */}
        <Card className="mt-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">Order #{order.id}</p>
              <h1 className="mt-1 text-lg font-bold text-stone-900 dark:text-white">{order.supplier_name}</h1>
              <p className="mt-1 line-clamp-2 text-sm text-stone-600 dark:text-stone-300">{order.rfq_summary}</p>
            </div>
            <Badge className="bg-primary-50 text-primary-700">Buyer: {order.buyer_name}</Badge>
          </div>
        </Card>

        {/* Transport booking section */}
        <h2 className="mt-8 flex items-center gap-2 text-lg font-bold tracking-tight">
          <Truck size={20} className="text-primary-600" />
          {booking ? "Transport booked" : "Book transport"}
        </h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          StarAct books local transport to move the goods. Our commission applies to the transport
          fee only — never to your trade value.
        </p>

        {!booking ? (
          <Card className="mt-4 p-6">
            <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Transport partner</label>
            <div className="mt-2 space-y-2">
              {partners.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPartnerId(p.id)}
                  className={
                    partnerId === p.id
                      ? "flex w-full items-center justify-between rounded-lg border-2 border-primary-500 bg-primary-50 px-4 py-3 text-left"
                      : "flex w-full items-center justify-between rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-left hover:border-primary-300"
                  }
                >
                  <div>
                    <p className="text-sm font-medium text-stone-900 dark:text-white">{p.name}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {p.vehicle_type.replace("_", " ")} · {p.service_area} · {formatINR(p.base_fare_per_km)}/km
                    </p>
                  </div>
                  {p.verified && <BadgeCheck size={16} className="text-emerald-600" />}
                </button>
              ))}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Pickup</label>
                <Input className="mt-1.5" value={pickup} onChange={(e) => setPickup(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Drop</label>
                <Input className="mt-1.5" value={drop} onChange={(e) => setDrop(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Distance (km)</label>
                <Input
                  className="mt-1.5"
                  type="number"
                  min="1"
                  max="500"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                />
              </div>
            </div>

            {/* Fare + commission breakdown */}
            <div className="mt-6 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">Fare estimate</p>
              <div className="mt-2 space-y-1.5 text-sm">
                <div className="flex justify-between text-stone-600 dark:text-stone-300">
                  <span>{distanceNum || 0} km × {formatINR(partner?.base_fare_per_km ?? 0)}/km</span>
                  <span>{formatINR(fare)}</span>
                </div>
                <div className="flex justify-between font-medium text-stone-900 dark:text-white">
                  <span>Transport fare (paid to partner)</span>
                  <span>{formatINR(fare)}</span>
                </div>
                <div className="flex justify-between text-primary-700">
                  <span>StarAct commission (10% of transport fee)</span>
                  <span>{formatINR(commission)}</span>
                </div>
              </div>
              <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
                Goods value is never touched by StarAct — commission is on transport only.
              </p>
            </div>

            <Button className="mt-6 w-full" size="lg" onClick={book} disabled={bookingNow || !partner}>
              {bookingNow ? "Booking…" : "Confirm transport booking"}
            </Button>
          </Card>
        ) : (
          <Card className="mt-4 p-6">
            <div className="flex items-center gap-2">
              <Truck className="text-primary-600" size={18} />
              <p className="font-semibold">{booking.partner_name}</p>
              <Badge className="bg-primary-50 text-primary-700">{booking.vehicle_type.replace("_", " ")}</Badge>
              <Badge className="bg-emerald-50 text-emerald-700">{booking.status.replace("_", " ")}</Badge>
            </div>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-1.5 text-stone-600 dark:text-stone-300">
                <MapPin size={14} className="mt-0.5 shrink-0" /> {booking.pickup_address}
              </div>
              <div className="flex items-start gap-1.5 text-stone-600 dark:text-stone-300">
                <Warehouse size={14} className="mt-0.5 shrink-0" /> {booking.drop_address}
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800 p-4 text-sm">
              <div className="flex justify-between text-stone-600 dark:text-stone-300">
                <span>{booking.distance_km} km fare</span>
                <span>{formatINR(booking.fare)}</span>
              </div>
              <div className="mt-1.5 flex justify-between font-medium text-stone-900 dark:text-white">
                <span>Transport fare</span>
                <span>{formatINR(booking.fare)}</span>
              </div>
              <div className="mt-1.5 flex justify-between font-medium text-primary-700">
                <span>StarAct commission (10%)</span>
                <span>{formatINR(booking.commission)}</span>
              </div>
            </div>
            <div className="mt-6 flex items-center gap-2 rounded-lg bg-primary-50 p-4 text-sm text-primary-800">
              <Package size={16} />
              Order is now in transit with the booked partner. Your goods are on the way.
            </div>
            <div className="mt-4 flex gap-3">
              <Button variant="outline" onClick={() => router.push("/rfq")}>
                New requirement
              </Button>
              <Button variant="ghost" onClick={() => router.push("/admin")}>
                View in admin dashboard
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
