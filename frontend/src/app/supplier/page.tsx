"use client";

import { useState } from "react";
import { Building2, CheckCircle2, Search } from "lucide-react";
import { api, CATEGORY_LABELS, type Business } from "@/lib/api";
import { Button, Card, Input, Textarea, VerificationBadge } from "@/components/ui";

export default function SupplierPage() {
  const [phone, setPhone] = useState("");
  const [found, setFound] = useState<Business | null>(null);
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [gst, setGst] = useState("");
  const [searching, setSearching] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [error, setError] = useState("");

  // Claim check mirrors the backend: last-4 of the listing phone.
  async function findListing() {
    setError("");
    setFound(null);
    setClaimed(false);
    setSearching(true);
    try {
      const all = await api.listBusinesses("admin");
      const match = all.find(
        (b) => b.phone.replace(/\s/g, "").endsWith(phone.replace(/\s/g, "").slice(-4)) && b.type === "supplier"
      );
      if (!match) {
        setError("No listing found with that phone. If you are new, please register first.");
      } else {
        setFound(match);
        setCategory(match.category);
        setDescription(match.description);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    }
    setSearching(false);
  }

  async function claim() {
    if (!found) return;
    setClaiming(true);
    setError("");
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/businesses/${found.id}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, category, description, gst_number: gst }),
      }).then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || "Claim failed");
        return r.json();
      });
      setClaimed(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Claim failed");
    }
    setClaiming(false);
  }

  return (
    <div className="container-page py-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Building2 className="text-primary-600" size={24} /> Supplier onboarding
        </h1>
        <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
          Find your listing by phone, verify ownership, and complete your profile
          to appear in buyer matches.
        </p>

        {claimed ? (
          <Card className="mt-8 p-8 text-center">
            <CheckCircle2 className="mx-auto text-emerald-600" size={40} />
            <h2 className="mt-3 text-lg font-bold">Listing verified &amp; matchable!</h2>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
              Buyers posting matching requirements will now see your business in their AI-ranked matches.
            </p>
          </Card>
        ) : (
          <>
            <Card className="mt-6 p-6">
              <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Business phone</label>
              <div className="mt-2 flex gap-2">
                <Input
                  placeholder="+91 …"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <Button onClick={findListing} disabled={searching || phone.length < 4}>
                  <Search size={16} /> {searching ? "Searching…" : "Find listing"}
                </Button>
              </div>
              <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
                We verify ownership by matching your phone against listing records.
              </p>
            </Card>

            {found && (
              <Card className="mt-4 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-stone-900 dark:text-white">{found.name}</h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{found.address}</p>
                  </div>
                  <VerificationBadge state={found.verification_state} />
                </div>

                <div className="mt-5">
                  <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Category</label>
                  <select
                    className="mt-1.5 h-10 w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-sm focus:border-primary-500 focus:outline-none"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {Object.entries(CATEGORY_LABELS)
                      .filter(([k]) => k !== "general")
                      .map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                  </select>
                </div>
                <div className="mt-4">
                  <label className="text-sm font-medium text-stone-700 dark:text-stone-200">What you supply</label>
                  <Textarea
                    className="mt-1.5"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                <div className="mt-4">
                  <label className="text-sm font-medium text-stone-700 dark:text-stone-200">
                    GST number <span className="text-stone-400">(optional — adds a verified badge)</span>
                  </label>
                  <Input
                    className="mt-1.5"
                    placeholder="09ABCDE1234F1Z5"
                    value={gst}
                    onChange={(e) => setGst(e.target.value)}
                  />
                </div>

                {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
                <Button className="mt-6 w-full" size="lg" onClick={claim} disabled={claiming}>
                  {claiming ? "Verifying…" : "Verify & go matchable"}
                </Button>
              </Card>
            )}
          </>
        )}

        {error && !found && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}
