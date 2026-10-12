"use client";
import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Button, Card, ErrorNote, Field, SuccessNote } from '@/components/ui';
import { PasswordInput } from '@/components/features/auth/password-input';
export default function ResetPassword() {
  const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await api.auth('reset-confirm', { password }); setPassword(''); setDone(true); } catch(e) { setError(e instanceof Error ? e.message : 'Open your recovery link again.'); } finally { setBusy(false); } }
  return <div className="account-screen container-page py-12 sm:py-16"><Card className="mx-auto max-w-md p-8"><h1 className="text-3xl font-medium">A fresh start.</h1><p className="my-4 text-sm text-muted">Open your email recovery link in the browser where you requested it.</p><ErrorNote>{error}</ErrorNote>{done ? <><SuccessNote>Your password is updated.</SuccessNote><Link href="/workspace" className="action-link mt-5">Your workspace</Link></> : <form onSubmit={submit} className="space-y-5"><Field htmlFor="new-password" label="New password" hint="8–128 characters"><PasswordInput id="new-password" autoComplete="new-password" minLength={8} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} required /></Field><Button type="submit" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</Button></form>}</Card></div>;
}
