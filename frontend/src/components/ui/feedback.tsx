import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import type { HTMLAttributes } from "react";

/** Honest empty state — an empty production directory is expected, not an error. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ElementType;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-xl border border-dashed border-stone-600 bg-canvas px-6 py-12 text-center",
        className
      )}
    >
      {Icon && (
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-stone-400 shadow-card  ">
          <Icon size={20} aria-hidden />
        </span>
      )}
      <p className="mt-3 text-sm font-semibold text-white ">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-stone-300 ">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Inline error panel. */
export function ErrorNote({ children, className }: { children?: React.ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className={cn(
        "rounded-lg border border-red-900/60 bg-red-950/40 px-3 py-2 text-sm text-red-300",
        className
      )}
    >
      {children}
    </p>
  );
}

/** Inline success / confirmation panel. */
export function SuccessNote({ children, className }: { children?: React.ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p
      role="status"
      className={cn(
        "rounded-lg border border-emerald-900/60 bg-emerald-950/40 px-3 py-2 text-sm text-emerald-300",
        className
      )}
    >
      {children}
    </p>
  );
}

/** Loading placeholder that matches the card shape it replaces. */
export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <Loader2 className="animate-spin text-primary-400 " size={26} aria-hidden />
      <p className="text-sm text-stone-300 ">{label}</p>
    </div>
  );
}

/** Neutral information panel (fare breakdowns, commission notes). */
export function InfoPanel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-stone-700 bg-canvas p-4",
        className
      )}
      {...props}
    />
  );
}
