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
        "flex flex-col items-center rounded-xl border border-dashed border-stone-300 bg-stone-50 px-6 py-12 text-center",
        "dark:border-stone-800 dark:bg-stone-900/50",
        className
      )}
    >
      {Icon && (
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-400 shadow-card dark:bg-stone-800 dark:shadow-none">
          <Icon size={20} aria-hidden />
        </span>
      )}
      <p className="mt-3 text-sm font-semibold text-stone-900 dark:text-white">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-stone-600 dark:text-stone-300">{description}</p>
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
        "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700",
        "dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300",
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
        "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800",
        "dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300",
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
      <Loader2 className="animate-spin text-primary-600 dark:text-primary-400" size={26} aria-hidden />
      <p className="text-sm text-stone-600 dark:text-stone-300">{label}</p>
    </div>
  );
}

/** Neutral information panel (fare breakdowns, commission notes). */
export function InfoPanel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-stone-200 bg-stone-50 p-4",
        "dark:border-stone-800 dark:bg-stone-800/50",
        className
      )}
      {...props}
    />
  );
}
