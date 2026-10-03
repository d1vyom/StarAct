import { cn } from "@/lib/utils";
import { ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import type { HTMLAttributes } from "react";

type Tone = "neutral" | "primary" | "success" | "warning" | "info" | "danger";

const TONES: Record<Tone, string> = {
  neutral: "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  primary: "bg-primary-50 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300",
  success:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400",
  warning: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400",
  info: "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  danger: "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        TONES[tone],
        className
      )}
      {...props}
    />
  );
}

/** Verification state for a business listing. */
export function VerificationBadge({ state }: { state: string }) {
  if (state === "verified") {
    return (
      <Badge tone="success">
        <ShieldCheck size={12} aria-hidden />
        Verified
      </Badge>
    );
  }
  if (state === "contacted") {
    return (
      <Badge tone="warning">
        <ShieldQuestion size={12} aria-hidden />
        Contacted
      </Badge>
    );
  }
  return (
    <Badge tone="neutral">
      <ShieldAlert size={12} aria-hidden />
      Unverified
    </Badge>
  );
}

/** Bookable fleet marker — only verified vehicles can be booked. */
export function VerifiedFleetBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <Badge tone="success">
      <ShieldCheck size={12} aria-hidden />
      Verified
    </Badge>
  ) : (
    <Badge tone="warning">
      <ShieldAlert size={12} aria-hidden />
      Awaiting verification
    </Badge>
  );
}

/** Small labelled figure used on the admin dashboard and in fare breakdowns. */
export function Stat({
  label,
  value,
  icon: Icon,
  className,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ElementType;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900", className)}>
      {Icon && (
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300">
          <Icon size={18} aria-hidden />
        </span>
      )}
      <p className="mt-3 text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
        {value}
      </p>
      <p className="text-sm text-stone-500 dark:text-stone-400">{label}</p>
    </div>
  );
}

/** Horizontal match-score meter. */
export function ScoreBar({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(score * 100)));
  return (
    <div className="flex items-center gap-2" title={`Match fit ${pct}%`}>
      <div
        className="h-1.5 w-20 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Match fit"
      >
        <div className="h-full rounded-full bg-primary-500" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-semibold tabular-nums text-stone-700 dark:text-stone-300">
        {pct}%
      </span>
    </div>
  );
}
