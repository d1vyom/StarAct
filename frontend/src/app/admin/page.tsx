"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Building2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Loader2,
  LogOut,
  RefreshCw,
  Truck,
  Upload,
  type LucideIcon,
} from "lucide-react";
import {
  api,
  ApiError,
  type AdminOverview,
  type Business,
  type ImportResult,
  type Order,
  type TransportPartner,
} from "@/lib/api";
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
  Stat,
  SuccessNote,
  Tabs,
  VerificationBadge,
  VerifiedFleetBadge,
  type TabItem,
} from "@/components/ui";

type Tab = "businesses" | "transporters" | "orders" | "import";

export default function AdminPage() {
  const [token, setToken] = useState("");
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState<Tab>("businesses");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [transporters, setTransporters] = useState<TransportPartner[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* ----------------------------- import state ---------------------------- */
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const verifyToken = useCallback(async (candidate: string) => {
    setChecking(true);
    setAuthError("");
    try {
      await api.adminSignIn(candidate);
      setToken("");
      setAuthed(true);
      return true;
    } catch (e) {
      setAuthed(false);
      setAuthError(
        e instanceof ApiError && e.status === 401
          ? "That token was rejected. Check ADMIN_TOKEN in backend/.env."
          : "Could not reach the API."
      );
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void api.adminSession().then(session => setAuthed(session.authenticated)).catch(() => setAuthed(false));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ov, bs, ps, ords] = await Promise.all([
        api.getAdminOverview(),
        api.listAllBusinesses(),
        api.listAllTransporters(),
        api.listAllOrders(),
      ]);
      setOverview(ov);
      setBusinesses(bs);
      setTransporters(ps);
      setOrders(ords);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load admin data.");
      setAuthed(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authed) void load();
  }, [authed, load]);

  async function signOut() {
    try { await api.adminSignOut(); }
    catch { setError("Could not end team session. Retry sign-out."); return; }
    setAuthed(false);
    setToken("");
    setOverview(null);
    setBusinesses([]);
    setTransporters([]);
    setOrders([]);
  }

  async function toggleBusiness(b: Business) {
    setBusyId(`b-${b.id}`);
    setError("");
    try {
      const updated = await api.verifyBusiness(b.id);
      setBusinesses((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Verification failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleTransporter(p: TransportPartner) {
    setBusyId(`t-${p.id}`);
    setError("");
    try {
      const updated = await api.verifyTransportPartner(p.id);
      setTransporters((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Verification failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function downloadTemplate() {
    setDownloadError("");
    try {
      await api.downloadTemplate();
    } catch (e) {
      setDownloadError(e instanceof ApiError ? e.message : "Download failed.");
    }
  }

  async function upload(file: File) {
    setImporting(true);
    setImportResult(null);
    setDownloadError("");
    try {
      const result = await api.importSpreadsheet(file);
      setImportResult(result);
      await load();
    } catch (e) {
      setDownloadError(e instanceof ApiError ? e.message : "Import failed.");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  /* ------------------------------ token gate ----------------------------- */

  if (!authed) {
    return (
      <div className="container-page py-16 sm:py-24">
        <div className="mx-auto max-w-md">
          <PageHeading
            eyebrow="StarAct team"
            title="Team sign-in"
            description="This area is for the StarAct team. Enter the shared admin token to review registrations, verify listings, and import field-visit sheets."
          />
          <Card className="mt-8 p-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void verifyToken(token.trim());
              }}
              className="space-y-4"
              noValidate
            >
              <Field
                label="Admin token"
                htmlFor="token"
                required
                hint="Sent as the X-Admin-Token header. Stored in this tab only and cleared when it closes."
              >
                <Input
                  id="token"
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ADMIN_TOKEN from backend/.env"
                  autoComplete="off"
                />
              </Field>
              <ErrorNote>{authError}</ErrorNote>
              <Button type="submit" className="w-full" disabled={checking || token.trim().length === 0}>
                {checking ? "Checkingâ€¦" : "Sign in"}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    );
  }

  /* -------------------------------- shell -------------------------------- */

  const stats: { icon: LucideIcon; label: string; value: string }[] = [
    {
      icon: Building2,
      label: "Businesses",
      value: overview ? `${overview.verified} / ${overview.total_businesses} verified` : "â€”",
    },
    {
      icon: Truck,
      label: "Fleet",
      value: overview
        ? `${overview.verified_transporters} / ${overview.total_transporters} verified`
        : "â€”",
    },
    { icon: ClipboardList, label: "RFQs posted", value: overview ? String(overview.total_rfqs) : "â€”" },
    {
      icon: Truck,
      label: "Orders / bookings",
      value: overview ? `${overview.total_orders} / ${overview.total_bookings}` : "â€”",
    },
    {
      icon: IndianRupee,
      label: "Commission earned",
      value: overview ? formatINR(overview.total_commission) : "â€”",
    },
  ];

  const tabs: TabItem<Tab>[] = [
    { id: "businesses", label: "Businesses", icon: Building2, count: businesses.length },
    { id: "transporters", label: "Fleet", icon: Truck, count: transporters.length },
    { id: "orders", label: "Orders", icon: ClipboardList, count: orders.length },
    { id: "import", label: "Import", icon: FileSpreadsheet },
  ];

  return (
    <div className="container-page py-10 sm:py-14">
      <PageHeading
        eyebrow="StarAct team"
        title="Admin dashboard"
        description="Verify registrations after a phone call or field visit, and import the sheet your team fills in during visits."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} aria-hidden /> Refresh
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut size={14} aria-hidden /> Sign out
            </Button>
          </>
        }
      />

      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {stats.map((s) => (
          <Stat key={s.label} icon={s.icon} label={s.label} value={s.value} />
        ))}
      </div>

      <div className="mt-8">
        <Tabs items={tabs} value={tab} onChange={setTab} ariaLabel="Admin sections" />
      </div>

      <ErrorNote className="mt-4">{error}</ErrorNote>

      {/* ------------------------------ businesses --------------------------- */}
      {tab === "businesses" && (
        <Card className="mt-4 overflow-hidden">
          {businesses.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Building2}
                title="No registrations yet"
                description="Businesses self-register from the site, or you can import a filled field-visit sheet from the Import tab."
                action={<Button onClick={() => setTab("import")}>Go to import</Button>}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[46rem] text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500 dark:border-stone-800 dark:bg-stone-800/60 dark:text-stone-400">
                  <tr>
                    <th scope="col" className="px-4 py-3">Business</th>
                    <th scope="col" className="px-4 py-3">Category</th>
                    <th scope="col" className="px-4 py-3">Phone</th>
                    <th scope="col" className="px-4 py-3">Source</th>
                    <th scope="col" className="px-4 py-3">State</th>
                    <th scope="col" className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {businesses.map((b) => (
                    <tr key={b.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                      <td className="px-4 py-3">
                        <p className="font-medium text-stone-900 dark:text-white">{b.name}</p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {b.type} Â· {b.address || "No address"}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {categoryLabel(b.category)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-stone-600 dark:text-stone-300">
                        {b.phone}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={b.source === "import" ? "info" : "neutral"}>{b.source}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <VerificationBadge state={b.verification_state} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant={b.verification_state === "verified" ? "danger" : "primary"}
                          onClick={() => void toggleBusiness(b)}
                          disabled={busyId === `b-${b.id}`}
                        >
                          {busyId === `b-${b.id}`
                            ? "â€¦"
                            : b.verification_state === "verified"
                              ? "Un-verify"
                              : "Verify"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* ------------------------------ transporters ------------------------- */}
      {tab === "transporters" && (
        <Card className="mt-4 overflow-hidden">
          {transporters.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Truck}
                title="No transport partners yet"
                description="Operators register from the site or arrive through a field-visit sheet. Only verified vehicles are bookable."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[42rem] text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500 dark:border-stone-800 dark:bg-stone-800/60 dark:text-stone-400">
                  <tr>
                    <th scope="col" className="px-4 py-3">Operator</th>
                    <th scope="col" className="px-4 py-3">Vehicle</th>
                    <th scope="col" className="px-4 py-3">Service area</th>
                    <th scope="col" className="px-4 py-3">Base fare</th>
                    <th scope="col" className="px-4 py-3">State</th>
                    <th scope="col" className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {transporters.map((p) => (
                    <tr key={p.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                      <td className="px-4 py-3">
                        <p className="font-medium text-stone-900 dark:text-white">{p.name}</p>
                        <p className="text-xs tabular-nums text-stone-500 dark:text-stone-400">
                          {p.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {vehicleLabel(p.vehicle_type)}
                      </td>
                      <td className="px-4 py-3 text-stone-600 dark:text-stone-300">{p.service_area}</td>
                      <td className="px-4 py-3 tabular-nums text-stone-600 dark:text-stone-300">
                        {formatINR(Number(p.base_fare_per_km))}/km
                      </td>
                      <td className="px-4 py-3">
                        <VerifiedFleetBadge verified={p.verified} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant={p.verified ? "danger" : "primary"}
                          onClick={() => void toggleTransporter(p)}
                          disabled={busyId === `t-${p.id}`}
                        >
                          {busyId === `t-${p.id}` ? "â€¦" : p.verified ? "Un-verify" : "Verify"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* -------------------------------- orders ----------------------------- */}
      {tab === "orders" && (
        <div className="mt-4 space-y-3">
          {orders.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No orders yet"
              description="Orders appear here once a buyer confirms a supplier from their matches."
            />
          ) : (
            orders.map((o) => (
              <Card key={o.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900 dark:text-white">
                      Order #{o.id} Â· {o.supplier_name}
                    </p>
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      Buyer {o.buyer_name} Â· {formatDate(o.created_at)}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm text-stone-600 dark:text-stone-300">
                      {o.rfq_summary}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={o.status === "in_transit" ? "info" : "primary"}>
                      {humanize(o.status)}
                    </Badge>
                    {o.booking && (
                      <Badge tone="neutral">
                        {o.booking.partner_name} Â· {formatINR(Number(o.booking.fare))} fare Â·{" "}
                        <span className="font-semibold text-primary-700 dark:text-primary-400">
                          {formatINR(Number(o.booking.commission))} commission
                        </span>
                      </Badge>
                    )}
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* -------------------------------- import ----------------------------- */}
      {tab === "import" && (
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="font-bold text-stone-900 dark:text-white">1. Download the template</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              The workbook has two sheets â€” <strong>Businesses</strong> and{" "}
              <strong>Transporters</strong> â€” with header rows only. Fill it in during your field
              visits. Never store filled copies in the repository.
            </p>
            <Button className="mt-4" variant="outline" onClick={() => void downloadTemplate()}>
              <Download size={16} aria-hidden /> Download .xlsx template
            </Button>

            <div className="mt-6 border-t border-stone-100 pt-4 dark:border-stone-800">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-white">Businesses sheet</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">name</code>,{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">type</code> (supplier |
                buyer),{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">category</code>,{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">description</code>,{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">address</code>,{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">phone</code> (required,
                10+ digits),{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">gst_number</code>,{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">
                  verification_state
                </code>
                .
              </p>

              <h3 className="mt-4 text-sm font-semibold text-stone-900 dark:text-white">
                Transporters sheet
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">name</code>,{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">phone</code>{" "}
                (required),{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">vehicle_type</code>{" "}
                (e_rickshaw, auto, cab, chota_hathi, tempo, mini_truck, truck),{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">service_area</code>,{" "}
                <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">verified</code>.
              </p>
              <p className="mt-3 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                Rows are matched on the <strong>normalized phone number</strong> â€” re-uploading the
                same sheet updates existing rows instead of creating duplicates. Anything without an
                explicit <code className="dark:bg-stone-800">verified</code> stays unverified.
              </p>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="font-bold text-stone-900 dark:text-white">2. Upload the filled sheet</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              Accepts <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">.xlsx</code>{" "}
              or <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">.csv</code>. A CSV
              uses a single sheet with a <code className="dark:bg-stone-800">kind</code> column set to{" "}
              <code className="dark:bg-stone-800">business</code> or{" "}
              <code className="dark:bg-stone-800">transporter</code>.
            </p>

            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.csv"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />

            <Button
              className="mt-4"
              variant="outline"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
            >
              {importing ? (
                <>
                  <Loader2 className="animate-spin" size={16} aria-hidden /> Importingâ€¦
                </>
              ) : (
                <>
                  <Upload size={16} aria-hidden /> Choose file to import
                </>
              )}
            </Button>

            <ErrorNote className="mt-4">{downloadError}</ErrorNote>

            {importResult && (
              <div className="mt-4 space-y-3">
                <SuccessNote>
                  Import complete â€” {importResult.businesses_created} businesses created,{" "}
                  {importResult.businesses_updated} updated, {importResult.transporters_created}{" "}
                  transport partners created, {importResult.transporters_updated} updated.
                </SuccessNote>

                {importResult.errors.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/40">
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                      {importResult.errors.length} row
                      {importResult.errors.length === 1 ? "" : "s"} skipped
                    </p>
                    <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs text-amber-800 dark:text-amber-300">
                      {importResult.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <p className="mt-6 border-t border-stone-100 pt-4 text-xs leading-relaxed text-stone-500 dark:border-stone-800 dark:text-stone-400">
              Imported rows are stored with source{" "}
              <code className="rounded bg-stone-100 px-1 py-0.5 dark:bg-stone-800">import</code> and stay
              unverified until you verify them from the Businesses or Fleet tab.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
