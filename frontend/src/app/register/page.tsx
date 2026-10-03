"use client";

import { useState } from "react";
import { Building2, CheckCircle2, ShoppingBag, Truck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_OPTIONS, VEHICLE_OPTIONS } from "@/lib/utils";
import {
  Button,
  Card,
  ErrorNote,
  Field,
  Input,
  PageHeading,
  Select,
  Tabs,
  Textarea,
  type TabItem,
} from "@/components/ui";

type Tab = "supplier" | "buyer" | "transporter";

const TABS: TabItem<Tab>[] = [
  { id: "supplier", label: "Supplier", icon: Building2 },
  { id: "buyer", label: "Buyer", icon: ShoppingBag },
  { id: "transporter", label: "Transport", icon: Truck },
];

const NEXT_STEPS: Record<Tab, { title: string; body: string }> = {
  supplier: {
    title: "Registration received",
    body: "Our team will call to verify your business. You appear in buyer matches and the directory once verified.",
  },
  buyer: {
    title: "Registration received",
    body: "You can post your first requirement right away — buyers do not wait for a verification call.",
  },
  transporter: {
    title: "Registration received",
    body: "Our team will call to verify your vehicle and service area. You become bookable once verified.",
  },
};

export default function RegisterPage() {
  const [tab, setTab] = useState<Tab>("supplier");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0]?.[0] ?? "kraft_paper");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [gst, setGst] = useState("");
  const [vehicle, setVehicle] = useState("tempo");
  const [area, setArea] = useState("Meerut city");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  function switchTab(next: Tab) {
    setTab(next);
    setError("");
    setDone(false);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (name.trim().length < 2) return setError("Please enter your business name.");
    if (phone.replace(/\D/g, "").length < 10)
      return setError("Please enter a valid phone number (10 digits).");

    setBusy(true);
    try {
      if (tab === "transporter") {
        await api.registerTransporter({
          name: name.trim(),
          phone: phone.trim(),
          vehicle_type: vehicle,
          service_area: area.trim() || "Meerut",
        });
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
      setError(e instanceof ApiError ? e.message : "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <PageHeading
          eyebrow="Join the network"
          title="Register on StarAct"
          description="Suppliers, buyers and transport partners all register here. You stay unverified until our team completes a quick phone call — that is what keeps the directory trustworthy."
        />

        <div className="mt-8">
          <Tabs items={TABS} value={tab} onChange={switchTab} ariaLabel="Registration type" />
        </div>

        {done ? (
          <Card className="mt-4 p-8 text-center">
            <CheckCircle2 className="mx-auto text-emerald-600 dark:text-emerald-400" size={40} aria-hidden />
            <h2 className="mt-4 text-lg font-bold text-stone-900 dark:text-white">
              {NEXT_STEPS[tab].title}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              {NEXT_STEPS[tab].body}
            </p>
            <p className="mt-4 text-xs text-stone-500 dark:text-stone-400">
              Keep the number {phone.trim()} handy — it is how you sign in to your workspace later.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
              {tab === "supplier" && (
                <Button onClick={() => (window.location.href = "/supplier")}>Open supplier workspace</Button>
              )}
              {tab === "transporter" && (
                <Button onClick={() => (window.location.href = "/transport")}>Open transport workspace</Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  setDone(false);
                  setName("");
                  setPhone("");
                  setDescription("");
                  setAddress("");
                  setGst("");
                }}
              >
                Register another
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="mt-4 p-6">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <Field
                label={tab === "transporter" ? "Operator or fleet name" : "Business name"}
                htmlFor="name"
                required
              >
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={tab === "transporter" ? "e.g. Sharma Goods Carrier" : "e.g. Meerut Carton Works"}
                  autoComplete="organization"
                />
              </Field>

              <Field
                label="Phone"
                htmlFor="phone"
                required
                hint="Used for the verification call and to open your workspace later."
              >
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  autoComplete="tel"
                />
              </Field>

              {tab === "supplier" && (
                <>
                  <Field label="Category" htmlFor="category" required>
                    <Select
                      id="category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {CATEGORY_OPTIONS.map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field
                    label="What you supply"
                    htmlFor="description"
                    hint="Grades, GSM, sizes, monthly capacity. This text drives matching, so be specific."
                  >
                    <Textarea
                      id="description"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="e.g. 120 GSM brown kraft rolls and sheets, weekly dispatch across Meerut."
                    />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Address" htmlFor="address">
                      <Input
                        id="address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Area, Meerut"
                      />
                    </Field>
                    <Field label="GST number" htmlFor="gst" hint="Optional. Adds a verified trade marker.">
                      <Input
                        id="gst"
                        value={gst}
                        onChange={(e) => setGst(e.target.value)}
                        placeholder="09ABCDE1234F1Z5"
                      />
                    </Field>
                  </div>
                </>
              )}

              {tab === "buyer" && (
                <Field label="Delivery address" htmlFor="address">
                  <Input
                    id="address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Godown or shop address, Meerut"
                  />
                </Field>
              )}

              {tab === "transporter" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Vehicle type" htmlFor="vehicle" required>
                    <Select id="vehicle" value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
                      {VEHICLE_OPTIONS.map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Service area" htmlFor="area">
                    <Input
                      id="area"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Meerut city"
                    />
                  </Field>
                </div>
              )}

              <ErrorNote>{error}</ErrorNote>

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy
                  ? "Submitting…"
                  : tab === "transporter"
                    ? "Register vehicle"
                    : `Register as ${tab}`}
              </Button>

              <p className="text-center text-xs text-stone-500 dark:text-stone-400">
                By registering you agree to be contacted by the StarAct team for verification.
              </p>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
