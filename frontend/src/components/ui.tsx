/** Minimal shadcn/ui-style primitives (Design.md: clarity, trust, tables). */
import { clsx, type ClassValue } from "clsx";
import { ShieldCheck, ShieldQuestion, ShieldAlert } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
};

export function Button({ className, variant = "primary", size = "md", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:pointer-events-none disabled:opacity-50",
        {
          "bg-primary-600 text-white hover:bg-primary-700": variant === "primary",
          "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50": variant === "outline",
          "text-slate-700 hover:bg-slate-100": variant === "ghost",
        },
        { "h-9 px-3 text-sm": size === "sm", "h-10 px-4 text-sm": size === "md", "h-12 px-6 text-base": size === "lg" },
        className
      )}
      {...props}
    />
  );
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-xl border border-slate-200 bg-white shadow-card", className)}>
      {children}
    </div>
  );
}

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", className)}>
      {children}
    </span>
  );
}

export function VerificationBadge({ state }: { state: string }) {
  if (state === "verified")
    return (
      <Badge className="bg-emerald-50 text-emerald-700">
        <ShieldCheck size={12} /> Verified
      </Badge>
    );
  if (state === "contacted")
    return (
      <Badge className="bg-amber-50 text-amber-700">
        <ShieldQuestion size={12} /> Contacted
      </Badge>
    );
  return (
    <Badge className="bg-slate-100 text-slate-600">
      <ShieldAlert size={12} /> Unverified
    </Badge>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100",
        className
      )}
      {...props}
    />
  );
}

export function ScoreBar({ score }: { score: number }) {
  const pct = Math.min(100, Math.round(score * 100));
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-primary-500" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-semibold text-slate-700">{pct}%</span>
    </div>
  );
}
