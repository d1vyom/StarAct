"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, ClipboardList, IndianRupee, RefreshCw, Truck } from "lucide-react";
import {
  api,
  CATEGORY_LABELS,
  formatINR,
  type AdminOverview,
  type Business,
  type Order,
} from "@/lib/api";
import { Badge, Button, Card, VerificationBadge } from "@/components/ui";

type Tab = "businesses" | "orders";

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("businesses");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [ov, bs, ords] = await Promise.all([
      api.getAdminOverview(),
      api.listBusinesses("admin"),
      api.listOrders(),
    ]);
    setOverview(ov);
    setBusinesses(bs);
    setOrders(ords);
    setLoading(false);
  }, []);

  useEffect(() => {
    load().catch(() => setLoading(false));
  }, [load]);

  async function toggleVerify(b: Business) {
    setBusyId(b.id);
    try {
      const updated = await api.verifyBusiness(b.id);
      setBusinesses((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setOverview((ov) =>
        ov ? { ...ov, ...recalc(ov, b.verification_state, updated.verification_state) } : ov
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    }
    setBusyId(null);
  }

  function recalc(
    ov: AdminOverview,
    from: string,
    to: string
  ): Partial<AdminOverview> {
    let { verified, unverified } = ov;
    if (from === "verified") verified -= 1;
    if (from === "unverified") unverified -= 1;
    if (to === "verified") verified += 1;
    if (to === "unverified") unverified += 1;
    return { verified, unverified };
  }

  const stats = [
    { icon: Building2, label: "Businesses", value: overview ? `${overview.total_businesses} (${overview.verified} verified)` : "—", tint: "bg-primary-50 text-primary-700" },
    { icon: ClipboardList, label: "RFQs posted", value: overview?.total_rfqs ?? "—", tint: "bg-sky-50 text-sky-700" },
    { icon: Truck, label: "Orders / bookings", value: overview ? `${overview.total_orders} / ${overview.total_bookings}` : "—", tint: "bg-amber-50 text-amber-700" },
    { icon: IndianRupee, label: "Commission earned", value: overview ? formatINR(overview.total_commission) : "—", tint: "bg-emerald-50 text-emerald-700" },
  ];

  return (
    <div className="container-page py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin dashboard</h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            Verify listings, monitor RFQs, orders and transport bookings.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <span className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${s.tint}`}>
              <s.icon size={18} />
            </span>
            <p className="mt-3 text-2xl font-bold tracking-tight text-stone-900 dark:text-white">{s.value}</p>
            <p className="text-sm text-stone-500 dark:text-stone-400">{s.label}</p>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <div className="mt-8 flex gap-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-1 w-fit">
        {(["businesses", "orders"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              tab === t
                ? "rounded-md bg-primary-600 px-4 py-1.5 text-sm font-medium text-white"
                : "rounded-md px-4 py-1.5 text-sm font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:bg-stone-800"
            }
          >
            {t === "businesses" ? `Businesses (${businesses.length})` : `Orders (${orders.length})`}
          </button>
        ))}
      </div>

      {tab === "businesses" && (
        <Card className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800 text-xs uppercase tracking-wide text-stone-500 dark:text-stone-400">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {businesses.map((b) => (
                <tr key={b.id} className="hover:bg-stone-50 dark:bg-stone-800">
                  <td className="px-4 py-3">
                    <p className="font-medium text-stone-900 dark:text-white">{b.name}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{b.address}</p>
                  </td>
                  <td className="px-4 py-3 text-stone-600 dark:text-stone-300">{CATEGORY_LABELS[b.category] ?? b.category}</td>
                  <td className="px-4 py-3 text-stone-600 dark:text-stone-300">{b.phone}</td>
                  <td className="px-4 py-3">
                    <Badge className={b.source === "maps" ? "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300" : "bg-sky-50 text-sky-700"}>
                      {b.source}
                    </Badge>
                  </td>
                  <td className="px-4 py-3"><VerificationBadge state={b.verification_state} /></td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant={b.verification_state === "verified" ? "outline" : "primary"}
                      onClick={() => toggleVerify(b)}
                      disabled={busyId === b.id}
                    >
                      {busyId === b.id
                        ? "…"
                        : b.verification_state === "verified"
                        ? "Un-verify"
                        : "Verify"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "orders" && (
        <div className="mt-4 space-y-3">
          {orders.length === 0 && (
            <Card className="p-10 text-center text-sm text-stone-500 dark:text-stone-400">
              No orders yet. Orders appear here once buyers confirm a match.
            </Card>
          )}
          {orders.map((o) => (
            <Card key={o.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-stone-900 dark:text-white">
                    Order #{o.id} · {o.supplier_name}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Buyer: {o.buyer_name} · {o.rfq_summary}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-primary-50 text-primary-700">{o.status.replace("_", " ")}</Badge>
                  {o.booking && (
                    <Badge className="bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200">
                      {o.booking.partner_name} · {formatINR(o.booking.fare)} fare ·{" "}
                      <span className="font-semibold text-primary-700">
                        {formatINR(o.booking.commission)} commission
                      </span>
                    </Badge>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
