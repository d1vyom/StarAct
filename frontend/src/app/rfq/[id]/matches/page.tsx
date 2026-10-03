"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, Loader2, MapPin, Phone, SearchX } from "lucide-react";
import { api, ApiError, type Match, type RFQ } from "@/lib/api";
import { categoryLabel } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  LoadingBlock,
  ScoreBar,
  VerificationBadge,
} from "@/components/ui";

const POLL_ATTEMPTS = 8;
const POLL_INTERVAL_MS = 900;

export default function MatchesPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const rfqId = Number(params.id);

  const [rfq, setRfq] = useState<RFQ | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selecting, setSelecting] = useState<number | null>(null);

  const load = useCallback(async () => {
    // Matching runs in a background task, so poll briefly until rows land.
    for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
      try {
        const [nextRfq, nextMatches] = await Promise.all([
          api.getRFQ(rfqId),
          api.getMatches(rfqId),
        ]);
        setRfq(nextRfq);
        setMatches(nextMatches);
        if (nextMatches.length > 0 || nextRfq.status === "matched") {
          setError("");
          setLoading(false);
          return;
        }
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Could not load matches.");
        setLoading(false);
        return;
      }
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    }
    setLoading(false);
  }, [rfqId]);

  useEffect(() => {
    if (!Number.isFinite(rfqId)) {
      setError("Invalid requirement id.");
      setLoading(false);
      return;
    }
    load();
  }, [rfqId, load]);

  async function selectSupplier(businessId: number) {
    setSelecting(businessId);
    setError("");
    try {
      const order = await api.createOrder(rfqId, businessId);
      router.push(`/rfq/${rfqId}/order/${order.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not create the order.");
      setSelecting(null);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-3xl">
          <LoadingBlock label="Matching your requirement against verified Meerut suppliers…" />
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        {rfq && (
          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Your requirement
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-800 dark:text-stone-200">
              {rfq.description}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              {rfq.quantity && <Badge>{rfq.quantity}</Badge>}
              {rfq.category && rfq.category !== "general" && (
                <Badge tone="primary">{categoryLabel(rfq.category)}</Badge>
              )}
              <span>posted by {rfq.buyer_name}</span>
            </div>
          </Card>
        )}

        <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-white">
            {matches.length === 0
              ? "No matches yet"
              : `${matches.length} verified supplier${matches.length === 1 ? "" : "s"} matched`}
          </h1>
          {matches.length > 0 && (
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Ranked by fit · reason shown for each
            </span>
          )}
        </div>

        <ErrorNote className="mt-4">{error}</ErrorNote>

        {matches.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={SearchX}
            title="No verified supplier matched this requirement"
            description="This is usually because the directory is still empty or no verified supplier covers this category yet. Try a broader description, or check back after more businesses get verified."
            action={
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link href="/rfq">
                  <Button variant="outline">Post another requirement</Button>
                </Link>
                <Link href="/directory">
                  <Button>Browse the directory</Button>
                </Link>
              </div>
            }
          />
        ) : (
          <ul role="list" aria-label="Ranked supplier matches" className="mt-4 space-y-3">
            {matches.map((m, idx) => (
              <li key={m.id}>
              <Card className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-stone-400">#{idx + 1}</span>
                      <h2 className="truncate font-semibold text-stone-900 dark:text-white">
                        {m.business.name}
                      </h2>
                      <VerificationBadge state={m.business.verification_state} />
                      <Badge tone="primary">{categoryLabel(m.business.category)}</Badge>
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                      {m.reason}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
                      {m.business.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} aria-hidden /> {m.business.address}
                        </span>
                      )}
                      {m.business.phone && (
                        <a
                          href={`tel:${m.business.phone.replace(/\s/g, "")}`}
                          className="inline-flex items-center gap-1 underline-offset-2 hover:text-primary-700 hover:underline dark:hover:text-primary-400"
                        >
                          <Phone size={12} aria-hidden /> {m.business.phone}
                        </a>
                      )}
                      {m.business.gst_number && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <BadgeCheck size={12} aria-hidden /> GST registered
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <ScoreBar score={m.score} />
                    <Button
                      size="sm"
                      onClick={() => selectSupplier(m.business.id)}
                      disabled={selecting !== null}
                    >
                      {selecting === m.business.id ? (
                        <>
                          <Loader2 className="animate-spin" size={14} aria-hidden /> Confirming…
                        </>
                      ) : (
                        "Select supplier"
                      )}
                    </Button>
                  </div>
                </div>
              </Card>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-8 flex items-start gap-1.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          <ArrowRight size={12} className="mt-0.5 shrink-0" aria-hidden />
          Deal pricing is negotiated directly with the supplier — StarAct never takes a cut of your
          trade value. Commission applies to the transport fee only.
        </p>
      </div>
    </div>
  );
}
