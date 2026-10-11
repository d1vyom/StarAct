import { cn } from "@/lib/utils";
import type {
  InputHTMLAttributes,
  LabelHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

const FIELD_BASE =
  "w-full rounded-xl border border-stone-300 bg-white text-sm text-stone-900 transition-colors " +
  "placeholder:text-stone-500 " +
  "focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100 " +
  "disabled:cursor-not-allowed disabled:bg-stone-50 disabled:text-stone-500 " +
  "dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500 " +
  "dark:focus:ring-primary-900/60 dark:disabled:bg-stone-800/50 dark:disabled:text-stone-500";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD_BASE, "h-11 px-3", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        FIELD_BASE,
        "h-11 cursor-pointer px-3",
        // native select arrows are invisible on dark backgrounds in some engines
        "dark:[&>option]:bg-stone-900 dark:[&>option]:text-stone-100",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(FIELD_BASE, "px-3 py-2", className)} {...props} />;
}

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("block text-sm font-medium text-stone-700 dark:text-stone-300", className)}
      {...props}
    />
  );
}

/** Label + control + optional hint, so forms stay visually consistent. */
export function Field({
  label,
  htmlFor,
  hint,
  required,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span aria-hidden="true" className="ml-0.5 text-red-500">*</span>}
      </Label>
      <div className="mt-1.5">{children}</div>
      {hint && <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">{hint}</p>}
    </div>
  );
}
