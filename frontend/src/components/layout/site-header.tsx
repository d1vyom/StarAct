"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';
export const NAV_LINKS = [
  { href: '/directory', label: 'Network' }, { href: '/marketplace', label: 'Marketplace' },
  { href: '/transport', label: 'Logistics' }, { href: '/#how-it-works', label: 'How it works' },
];
export function Wordmark() {
  return <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2.5" aria-label="StarAct home"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-ice dark:bg-ice dark:text-ink" aria-hidden><svg viewBox="0 0 32 32" className="h-6 w-6" fill="none"><path d="m16 2 3.4 10.6L30 16l-10.6 3.4L16 30l-3.4-10.6L2 16l10.6-3.4L16 2Z" fill="currentColor"/><circle cx="16" cy="16" r="3" className="fill-ink dark:fill-ice"/></svg></span><span className="text-xl font-semibold tracking-[-.06em]">StarAct<span className="ml-1 text-primary-600">.</span></span></Link>;
}
export function SiteHeader() {
  const pathname = usePathname(); const [open, setOpen] = useState(false); const [signedIn, setSignedIn] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null); const drawer = useRef<HTMLElement>(null);
  useEffect(() => { setOpen(false); api.browserSession().then(s => setSignedIn(!!s.user)).catch(() => setSignedIn(false)); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    drawer.current?.querySelector<HTMLElement>('a')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
      if (event.key === 'Tab') {
        const targets = [trigger.current, ...Array.from(drawer.current?.querySelectorAll<HTMLElement>('a,button') || [])].filter(Boolean) as HTMLElement[];
        const index = targets.indexOf(document.activeElement as HTMLElement);
        if (event.shiftKey && index <= 0) { event.preventDefault(); targets.at(-1)?.focus(); }
        else if (!event.shiftKey && index === targets.length - 1) { event.preventDefault(); targets[0]?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const links = NAV_LINKS.map(link => <Link key={link.href} href={link.href} onClick={() => setOpen(false)} aria-current={pathname === link.href ? 'page' : undefined} className={cn('flex min-h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors hover:bg-primary-50 dark:hover:bg-primary-900', pathname === link.href ? 'text-primary-700 dark:text-primary-300' : 'text-stone-600 dark:text-stone-300')}>{link.label}</Link>);
  const account = <Link href={signedIn ? '/workspace' : '/sign-in'} className="action-link text-sm">{signedIn ? 'Your workspace' : 'Join the network'}<ArrowUpRight size={16} aria-hidden /></Link>;
  return <header className="glass-header sticky top-0 z-40 border-b border-border"><div className="container-page flex h-20 items-center justify-between gap-4"><Wordmark /><nav aria-label="Primary" className="hidden items-center gap-1 md:flex">{links}</nav><div className="hidden items-center gap-3 md:flex"><ThemeToggle />{account}</div><div className="flex items-center gap-1 md:hidden"><ThemeToggle /><button ref={trigger} type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? 'Close menu' : 'Open menu'} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-primary-50 dark:hover:bg-primary-900">{open ? <X aria-hidden size={22} /> : <Menu aria-hidden size={22} />}</button></div></div>{open && <><button type="button" aria-hidden tabIndex={-1} onClick={() => { setOpen(false); trigger.current?.focus(); }} className="fixed inset-0 top-20 z-30 bg-ink/30 md:hidden" /><nav id="mobile-nav" ref={drawer} aria-label="Mobile" className="relative z-40 border-b border-border bg-surface p-4 shadow-xl md:hidden"><div className="container-page flex flex-col gap-2">{links}{account}</div></nav></>}</header>;
}
