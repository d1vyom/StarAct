"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, MapPin, Phone, Search } from "lucide-react";
import { api, CATEGORY_LABELS, type Match, type RFQ } from "@/lib/api";
import { Button, Card, ScoreBar, VerificationBadge, Badge } from "@/components/ui";

export default function MatchesPage() {
  const params = useParams();
  const router = useRouter();
  const rfqId = Number(params.id);
  const [rfq, setRfq] = useState<RFQ | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [selecting, setSelecting] = useState<number | null>(null);

  useEffect(() => {
    let tries = 0;
    const load = async () => {
      try {
        const [r, m] = await Promise.all([api.getRFQ(rfqId), api.getMatches(rfqId)]);
        setRfq(r);
        setMatches(m);
        // Matching runs in a background task — retry briefly until ready
        if (m.length === 0 && tries < 6) {
          tries += 1;
          setTimeout(load, 1000);
          return;
        }
      } catch {
        if (tries < 6) {
          tries += 1;
          setTimeout(load, 1000);
          return;
        }
      }
      setLoading(false);
    };
    load();
  }, [rfqId]);

  async function selectSupplier(businessId: number) {
    setSelecting(businessId);
    try {
      const order = await api.createOrder(rfqId, businessId);
      router.push(`/rfq/${rfqId}/order/${order.id}`);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Could not create order");
      setSelecting(null);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-20 text-center">
        <Search className="mx-auto animate-pulse text-primary-600" size={36} />
        <p className="mt-4 text-sm text-stone-600 dark:text-stone-300">Matching your requirement against verified Meerut suppliers…</p>
      </div>
    );
  }

  return (
    <div className="container-page py-10">
      <div className="mx-auto max-w-3xl">
        {/* RFQ summary */}
        <Card className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">Your requirement</p>
              <p className="mt-1.5 text-sm text-stone-800">{rfq?.description}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-stone-500 dark:text-stone-400">
                {rfq?.quantity && <Badge className="bg-stone-100 text-stone-700 dark:text-stone-200">{rfq.quantity}</Badge>}
                {rfq?.category && rfq.category !== "general" && (
                  <Badge className="bg-primary-50 text-primary-700">
                    {CATEGORY_LABELS[rfq.category] ?? rfq.category}
                  </Badge>
                )}
                <span>by {rfq?.buyer_name}</span>
              </div>
            </div>
          </div>
        </Card>

        <div className="mt-6 flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight">
            {matches.length} verified supplier{matches.length === 1 ? "" : "s"} matched
          </h1>
          <span className="text-xs text-stone-500 dark:text-stone-400">Ranked by AI fit · reasons shown</span>
        </div>

        {/* Ranked match list */}
        <div className="mt-4 space-y-3">
          {matches.map((m, idx) => (
            <Card key={m.id} className="p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-stone-400">#{idx + 1}</span>
                    <h3 className="truncate font-semibold text-stone-900 dark:text-white">{m.business.name}</h3>
                    <VerificationBadge state={m.business.verification_state} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-stone-600 dark:text-stone-300">{m.reason}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} /> {m.business.address}
                    </span>
                    {m.business.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone size={12} /> {m.business.phone}
                      </span>
                    )}
                    {m.business.gst_number && (
                      <span className="inline-flex items-center gap-1 text-emerald-600">
                        <BadgeCheck size={12} /> GST
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end">
                  <ScoreBar score={m.score} />
                  <Button
                    size="sm"
                    onClick={() => selectSupplier(m.business.id)}
                    disabled={selecting !== null}
                  >
                    {selecting === m.business.id ? "Confirming…" : "Select supplier"}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {matches.length === 0 && (
          <Card className="mt-6 p-10 text-center">
            <p className="text-sm text-stone-600 dark:text-stone-300">
              No verified suppliers matched yet. Try again in a moment or adjust your category.
            </p>
            <Button className="mt-4" variant="outline" onClick={() => router.push("/rfq")}>
              Post another requirement
            </Button>
          </Card>
        )}

        <p className="mt-6 flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
          Deal pricing is negotiated directly with the supplier — StarAct never takes a cut of your
          trade value. <ArrowRight size={12} /> Transport commission only.
        </p>
      </div>
    </div>
  );
}
