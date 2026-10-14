"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type BrowserSession } from '@/lib/api';
import { Button, ErrorNote, LoadingBlock } from '@/components/ui';
import { AuthForm } from './auth-form';

export function AccountGate({ children, setup = false, returnTo }: { children: React.ReactNode; setup?: boolean; returnTo?: string }) {
  const [session, setSession] = useState<BrowserSession | null>(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  async function load() { setLoading(true); setError(''); try { setSession(await api.browserSession()); } catch (e) { setError(e instanceof Error ? e.message : 'Account unavailable'); } finally { setLoading(false); } }
  useEffect(() => { void load(); }, []);
  if (loading) return <LoadingBlock label="Checking your account…" />;
  if (error || !session?.configured) return <div className="py-10"><ErrorNote>{error || 'Account sign-in is not configured yet. Please retry after the service is connected.'}</ErrorNote><Button className="mt-4" onClick={load}>Retry account connection</Button></div>;
  if (!session.user) return setup ? <AuthForm mode="sign-up" next="/register" /> : <div className="py-10"><h2 className="text-2xl font-medium">Your account keeps this private.</h2><p className="my-4 text-muted">Log in to manage your businesses, orders and deliveries.</p><Link href={returnTo ? "/sign-in?next="+encodeURIComponent(returnTo) : "/sign-in"} className="action-link">Log in to continue</Link></div>;
  return <>{children}</>;
}
