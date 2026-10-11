"use client";
import { useState } from 'react';
import { api } from '@/lib/api';
import { Button, Card, ErrorNote, Field, Input, SuccessNote } from '@/components/ui';

export function AuthForm({ mode = 'sign-in', next }: { mode?: 'sign-in' | 'sign-up' | 'reset'; next?: string }) {
  const [current, setCurrent] = useState(mode);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const destination = next || new URLSearchParams(location.search).get('next') || '/workspace';
      const result = await api.auth(current === 'reset' ? 'reset-request' : current, { email, password, next: destination });
      if (current === 'sign-in') location.assign(result.next || '/workspace');
      else { setPassword(''); setMessage(current === 'sign-up' ? 'Confirm your email using the link in your inbox, then sign in to complete your business profile.' : 'If an account exists, check your inbox for a recovery link. Open it in this browser to reset your password.'); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Account service unavailable. Retry.'); }
    finally { setBusy(false); }
  }
  async function google() {
    setBusy(true); setError('');
    try { const result = await api.auth('google', { next: next || new URLSearchParams(location.search).get('next') || '/workspace' }); if (result.url) location.assign(result.url); }
    catch (e) { setError(e instanceof Error ? e.message : 'Google sign-in is unavailable. Try email.'); }
    finally { setBusy(false); }
  }
  return <Card className="mx-auto w-full max-w-md p-6 sm:p-8"><p className="eyebrow">Your StarAct account</p><h1 className="mt-3 text-3xl font-medium tracking-tight">{current === 'sign-in' ? 'Good to see you.' : current === 'sign-up' ? 'Start something local.' : 'Let’s get you back in.'}</h1><p className="mb-6 mt-3 text-sm leading-6 text-muted">One account for your businesses, conversations and deliveries. Business verification is a separate team review.</p><ErrorNote>{error}</ErrorNote><SuccessNote>{message}</SuccessNote><form onSubmit={submit} className="mt-5 space-y-4"><Field htmlFor="email" label="Email address" required><Input id="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={e => setEmail(e.target.value)} /></Field>{current !== 'reset' && <Field htmlFor="password" label="Password" required hint="8–128 characters"><Input id="password" type="password" autoComplete={current === 'sign-up' ? 'new-password' : 'current-password'} minLength={8} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} /></Field>}<Button type="submit" disabled={busy} className="w-full">{busy ? 'Please wait…' : current === 'sign-in' ? 'Sign in' : current === 'sign-up' ? 'Create account' : 'Send recovery link'}</Button></form>{current !== 'reset' && <Button variant="outline" disabled={busy} onClick={google} className="mt-3 w-full">Continue with Google</Button>}<div className="mt-5 flex flex-wrap justify-between gap-2"><Button variant="ghost" size="sm" disabled={busy} onClick={() => { setCurrent(current === 'sign-in' ? 'sign-up' : 'sign-in'); setError(''); setMessage(''); }}>{current === 'sign-in' ? 'Create an account' : 'Back to sign in'}</Button>{current === 'sign-in' && <Button variant="ghost" size="sm" onClick={() => setCurrent('reset')}>Forgot password?</Button>}</div></Card>;
}
