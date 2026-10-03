"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_OPTIONS, cn } from "@/lib/utils";
import {
  Button,
  Card,
  ErrorNote,
  Field,
  Input,
  PageHeading,
  Textarea,
} from "@/components/ui";

const EXAMPLES = [
  "Need 500kg brown kraft paper rolls, 120 GSM, for our corrugated box plant. Weekly recurring supply.",
  "Looking for 3-ply printed corrugated cartons, custom sizes, around 2000 boxes per month for FMCG distribution.",
  "Require duplex board sheets with grey back, 300 GSM, cut sheets for carton making. Bulk monthly order.",
  "Want A4 copier paper 75 GSM, 200 cartons, government supply rate contract. Delivery to a school cluster.",
];

export default function RFQPage() {
  const router = useRouter();
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("");
  const [category, setCategory] = useState("general");
  const [buyerName, setBuyerName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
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
      setError(e instanceof ApiError ? e.message : "Could not submit your requirement.");
      setSubmitting(false);
    }
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <PageHeading
          eyebrow="Requirement"
          title="Post your requirement"
          description="Describe what you need in plain language. It is matched in the background against verified Meerut suppliers, and every match shows why it was picked."
        />

        <Card className="mt-8 p-6">
          <form onSubmit={submit} className="space-y-5" noValidate>
            <Field
              label="What do you need?"
              htmlFor="description"
              required
              hint="Mention grade, GSM, quantity and how often — that is what improves the ranking."
            >
              <Textarea
                id="description"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Need 500kg brown kraft paper rolls, 120 GSM, weekly supply for our box plant…"
              />
            </Field>

            <div>
              <span className="inline-flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                <Sparkles size={12} aria-hidden /> Or start from an example:
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {EXAMPLES.map((ex, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setDescription(ex)}
                    className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-stone-800 dark:bg-stone-800 dark:text-stone-300 dark:hover:border-primary-700 dark:hover:text-primary-300"
                  >
                    Example {i + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Quantity" htmlFor="quantity" hint="Optional">
                <Input
                  id="quantity"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="e.g. 500 kg, 2000 boxes/month"
                />
              </Field>
              <Field label="Your business name" htmlFor="buyer" hint="Optional">
                <Input
                  id="buyer"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g. Meerut Carton Works"
                />
              </Field>
            </div>

            <div>
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">Category</p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Optional — helps rank the match if your description is broad.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <CategoryChip
                  active={category === "general"}
                  onClick={() => setCategory("general")}
                  label="Any / not sure"
                />
                {CATEGORY_OPTIONS.map(([key, label]) => (
                  <CategoryChip
                    key={key}
                    active={category === key}
                    onClick={() => setCategory(key)}
                    label={label}
                  />
                ))}
              </div>
            </div>

            <ErrorNote>{error}</ErrorNote>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" size={18} aria-hidden /> Matching suppliers…
                </>
              ) : (
                <>
                  Find matching suppliers <ArrowRight size={18} aria-hidden />
                </>
              )}
            </Button>

            <p className="text-center text-xs text-stone-500 dark:text-stone-400">
              Deal pricing is negotiated directly with the supplier. StarAct earns commission on
              transport only.
            </p>
          </form>
        </Card>
      </div>
    </div>
  );
}

function CategoryChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500",
        active
          ? "bg-primary-600 text-white dark:bg-primary-500 dark:text-stone-950"
          : "border border-stone-200 bg-white text-stone-600 hover:border-primary-300 hover:text-primary-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-primary-700 dark:hover:text-primary-300"
      )}
    >
      {label}
    </button>
  );
}
