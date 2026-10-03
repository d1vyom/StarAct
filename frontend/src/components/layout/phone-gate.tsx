"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Loader2, LogOut, MessageSquareText, RefreshCw, ShieldCheck } from "lucide-react";
import {
  api,
  ApiError,
  getSession,
  setSession,
  type StoredSession,
} from "@/lib/api";
import { normalizePhoneInput } from "@/lib/phone";
import { Button, Card, ErrorNote, Field, Input } from "@/components/ui";

/**
 * Shared OTP gate for the /supplier and /transport workspaces.
 *
 * Flow: enter the registered phone → request a code (shown inline in dev mode
 * via DEMO_AUTH) → verify → the session token is held in sessionStorage and
 * attached by the API client to every workspace call. The gate restores an
 * existing session on mount by asking the API to validate it, so a refresh in
 * the same tab does not force a new OTP.
 *
 * `render(data)` is called with the authenticated phone and a `refresh` bump
 * counter the page can use to reload after mutations.
 */
export function PhoneGate({
  persona,
  render,
}: {
  persona: "supplier" | "transport";
  render: (ctx: { phone: string; refresh: number }) => React.ReactNode;
}) {
  const [phase, setPhase] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [session, setLocal] = useState<StoredSession | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  // Restore an existing session for this tab, if still valid server-side.
  useEffect(() => {
    const stored = getSession();
    if (!stored?.token) {
      setRestoring(false);
      return;
    }
    api
      .getSessionInfo()
      .then((info) => setLocal({ phone: info.phone, token: stored.token, createdAt: stored.createdAt }))
      .catch(() => {
        setSession(null);
        setLocal(null);
      })
      .finally(() => setRestoring(false));
  }, []);

  async function requestOtp(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const digits = normalizePhoneInput(phone);
    if (digits.length < 10) {
      setError("Enter the 10-digit phone number you registered with.");
      return;
    }
    setBusy(true);
    try {
      const result = await api.requestOtp(digits);
      setDemoCode(result.demo_code ?? null);
      setPhase("code");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not send the code.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const digits = normalizePhoneInput(phone);
    if (code.trim().length !== 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    try {
      const info = await api.verifyOtp(digits, code.trim());
      const stored: StoredSession = {
        phone: info.phone,
        token: info.token as string,
        createdAt: Date.now(),
      };
      setSession(stored);
      setLocal(stored);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  const signOut = useCallback(() => {
    setSession(null);
    setLocal(null);
    setPhase("phone");
    setCode("");
    setDemoCode(null);
    setError("");
  }, []);

  if (restoring) {
    return (
      <Card className="mt-8 p-6">
        <p className="flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
          <Loader2 size={16} className="animate-spin" aria-hidden /> Checking your session…
        </p>
      </Card>
    );
  }

  if (session) {
    return (
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <p className="inline-flex items-center gap-2 font-medium text-emerald-900 dark:text-emerald-200">
            <ShieldCheck size={15} aria-hidden /> Signed in as {session.phone}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setRefresh((r) => r + 1)}>
              <RefreshCw size={14} aria-hidden /> Refresh
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut size={14} aria-hidden /> Sign out
            </Button>
          </div>
        </div>
        {render({ phone: session.phone, refresh })}
      </div>
    );
  }

  return (
    <Card className="mt-8 p-6">
      <form
        onSubmit={phase === "phone" ? requestOtp : verifyOtp}
        className="space-y-4"
        noValidate
      >
        {phase === "phone" ? (
          <>
            <Field
              label="Registered phone number"
              htmlFor="gate-phone"
              required
              hint="We send a one-time code to this number to prove it is you."
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="gate-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  autoComplete="tel"
                />
                <Button type="submit" disabled={busy} className="shrink-0">
                  {busy ? (
                    <>
                      <Loader2 className="animate-spin" size={16} aria-hidden /> Sending…
                    </>
                  ) : (
                    <>
                      <MessageSquareText size={16} aria-hidden /> Send code
                    </>
                  )}
                </Button>
              </div>
            </Field>
            <ErrorNote>{error}</ErrorNote>
            {persona === "supplier" ? (
              <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                The code proves you own the number your listings are registered with — anyone who
                knows only the number can no longer open this workspace.
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                Prove you own your registered number to see your vehicles and bookings.
              </p>
            )}
          </>
        ) : (
          <>
            <Field
              label="One-time code"
              htmlFor="gate-code"
              required
              hint={`Sent to ${normalizePhoneInput(phone)}. Valid for 10 minutes.`}
            >
              <Input
                id="gate-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit code"
                className="text-center text-lg tracking-[0.4em]"
              />
            </Field>
            {demoCode && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                <span className="font-semibold">Dev mode:</span> your code is{" "}
                <span className="font-mono font-bold tracking-normal">{demoCode}</span>. Real SMS
                delivery is wired when an SMS provider is configured.
              </p>
            )}
            <ErrorNote>{error}</ErrorNote>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" disabled={busy} className="sm:flex-1">
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" size={16} aria-hidden /> Verifying…
                  </>
                ) : (
                  <>
                    <KeyRound size={16} aria-hidden /> Verify and continue
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setPhase("phone");
                  setCode("");
                  setDemoCode(null);
                  setError("");
                }}
              >
                Change number
              </Button>
            </div>
          </>
        )}
      </form>
    </Card>
  );
}
