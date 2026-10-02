"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { api, CATEGORY_LABELS } from "@/lib/api";
import { Button, Card, Input, Textarea } from "@/components/ui";

const EXAMPLES = [
  "Need 500kg brown kraft paper rolls, 120 GSM, for our corrugated box plant. Weekly recurring supply.",
  "Looking for 3-ply printed corrugated cartons, custom sizes, around 2000 boxes per month for FMCG distribution.",
  "Require duplex board sheets with grey back, 300 GSM, cut sheets for carton making. Bulk monthly order.",
  "Want A4 copier paper 75 GSM, 200 cartons, government supply rate contract. Delivery to school cluster.",
];

const CATEGORIES = Object.entries(CATEGORY_LABELS).filter(([k]) => k !== "general");

export default function RFQPage() {
  const router = useRouter();
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("");
  const [category, setCategory] = useState("general");
  const [buyerName, setBuyerName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (description.trim().length < 10) {
      setError("Please describe your requirement in at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const rfq = await api.submitRFQ({
        description: description.trim(),
        quantity: quantity.trim(),
        category,
        buyer_name: buyerName.trim() || "Guest Buyer",
      });
      router.push(`/rfq/${rfq.id}/matches`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setSubmitting(false);
    }
  }

  return (
    <div className="container-page py-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight">Post your requirement</h1>
        <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
          Describe what you need in plain language — our AI matches it to verified Meerut suppliers.
          No keyword games, no middlemen.
        </p>

        <Card className="mt-6 p-6">
          <label className="text-sm font-medium text-stone-700 dark:text-stone-200">
            What do you need?
          </label>
          <Textarea
            rows={4}
            className="mt-2"
            placeholder="e.g. Need 500kg brown kraft paper rolls, 120 GSM, weekly supply for our box plant…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
              <Sparkles size={12} /> Try an example:
            </span>
            {EXAMPLES.map((ex, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setDescription(ex)}
                className="rounded-full border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800 px-2.5 py-1 text-xs text-stone-600 dark:text-stone-300 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
              >
                Example {i + 1}
              </button>
            ))}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Quantity (optional)</label>
              <Input
                className="mt-1.5"
                placeholder="e.g. 500 kg, 2000 boxes/month"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Your business name (optional)</label>
              <Input
                className="mt-1.5"
                placeholder="e.g. Meerut Carton Works"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-5">
            <label className="text-sm font-medium text-stone-700 dark:text-stone-200">Category</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={
                    category === key
                      ? "rounded-full bg-primary-600 px-3 py-1.5 text-xs font-medium text-white"
                      : "rounded-full border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:border-primary-300 hover:text-primary-700"
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

          <Button className="mt-6 w-full" size="lg" onClick={submit} disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="animate-spin" size={18} /> Matching suppliers…
              </>
            ) : (
              <>
                Find matching suppliers <ArrowRight size={18} />
              </>
            )}
          </Button>
        </Card>
      </div>
    </div>
  );
}
