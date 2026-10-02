"use client";

import { useState } from "react";
import { Building2, CheckCircle2, ShoppingBag, Truck } from "lucide-react";
import { api, CATEGORY_LABELS, VEHICLE_LABELS } from "@/lib/api";
import { Button, Card, Input, Label, Select, Textarea } from "@/components/ui";

type Tab = "supplier" | "buyer" | "transporter";

const TABS: { id: Tab; label: string; icon: typeof Building2 }[] = [
  { id: "supplier", label: "Supplier", icon: Building2 },
  { id: "buyer", label: "Buyer", icon: ShoppingBag },
  { id: "transporter", label: "Transporter", icon: Truck },
];

export default function RegisterPage() {
  const [tab, setTab] = useState<Tab>("supplier");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("kraft_paper");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [gst, setGst] = useState("");
  const [vehicle, setVehicle] = useState("tempo");
  const [area, setArea] = useState("Meerut city");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (name.trim().length < 2) return setError("Please enter your business name.");
    if (phone.trim().length < 10) return setError("Please enter a valid phone number.");
    setBusy(true);
    try {
      if (tab === "transporter") {
        await api.registerTransporter({ name: name.trim(), phone: phone.trim(), vehicle_type: vehicle, service_area: area.trim() });
      } else {
        await api.registerBusiness({
          name: name.trim(),
          phone: phone.trim(),
          type: tab,
          category: tab === "buyer" ? "general" : category,
          description: description.trim(),
          address: address.trim(),
          gst_number: gst.trim(),
        });
      }
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Registration failed");
    }
    setBusy(false);
  }

  return (
    <div className="container-page py-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
          Register your business
        </h1>
        <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
          Suppliers, buyers and transport partners join the same verified network.
          Verification is completed over a quick phone call.
        </p>

        <div className="mt-6 flex gap-1 rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); setDone(false); setError(""); }}
              className={
                tab === t.id
                  ? "flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white dark:bg-primary-500 dark:text-stone-950"
                  : "flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
              }
            >
              <t.icon size={16} /> {t.label}
            </button>
          ))}
        </div>

        {done ? (
          <Card className="mt-4 p-8 text-center">
            <CheckCircle2 className="mx-auto text-emerald-600" size={40} />
            <h2 className="mt-3 text-lg font-bold text-stone-900 dark:text-white">
              Registration received
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-stone-600 dark:text-stone-300">
              {tab === "transporter"
                ? "Our team will call to verify your vehicle and service area. You will appear in booking options once verified."
                : tab === "supplier"
                ? "Our team will call to verify your listing. You will appear in buyer matches once verified."
                : "You can post your first requirement right away."}
            </p>
          </Card>
        ) : (
          <Card className="mt-4 space-y-4 p-6">
            <div>
              <Label>{tab === "transporter" ? "Operator / fleet name" : "Business name"}</Label>
              <Input className="mt-1.5" placeholder="e.g. Sharma Goods Carrier" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input className="mt-1.5" placeholder="+91 …" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>

            {tab === "supplier" && (
              <>
                <div>
                  <Label>Category</Label>
                  <Select className="mt-1.5" value={category} onChange={(e) => setCategory(e.target.value)}>
                    {Object.entries(CATEGORY_LABELS).filter(([k]) => k !== "general").map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>What you supply</Label>
                  <Textarea className="mt-1.5" rows={3} placeholder="Grades, sizes, capacity…" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Address</Label>
                    <Input className="mt-1.5" placeholder="Area, Meerut" value={address} onChange={(e) => setAddress(e.target.value)} />
                  </div>
                  <div>
                    <Label>GST (optional)</Label>
                    <Input className="mt-1.5" placeholder="09ABCDE1234F1Z5" value={gst} onChange={(e) => setGst(e.target.value)} />
                  </div>
                </div>
              </>
            )}

            {tab === "buyer" && (
              <div>
                <Label>Delivery address</Label>
                <Input className="mt-1.5" placeholder="Godown / shop address, Meerut" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
            )}

            {tab === "transporter" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Vehicle type</Label>
                  <Select className="mt-1.5" value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
                    {Object.entries(VEHICLE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Service area</Label>
                  <Input className="mt-1.5" value={area} onChange={(e) => setArea(e.target.value)} />
                </div>
              </div>
            )}

            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            <Button className="w-full" size="lg" onClick={submit} disabled={busy}>
              {busy ? "Submitting…" : tab === "transporter" ? "Register vehicle" : `Register as ${tab}`}
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}
